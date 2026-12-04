CREATE TABLE public.scheduled_jobs (code text PRIMARY KEY, label text NOT NULL, enabled boolean NOT NULL DEFAULT false, required_decisions text[] NOT NULL, max_attempts integer NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 10), updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.scheduled_jobs TO service_role;
ALTER TABLE public.scheduled_jobs ENABLE ROW LEVEL SECURITY;
INSERT INTO public.scheduled_jobs(code,label,required_decisions) VALUES('m2.expiry_review','Revisión de vencimientos documentales (30/15/7)',ARRAY['m2.alert_calendar','m2.alert_timezone','m2.alert_recipients']);

CREATE TABLE public.job_runs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), job_code text NOT NULL REFERENCES public.scheduled_jobs(code), run_key text NOT NULL, trigger text NOT NULL CHECK(trigger IN ('programado','manual','recuperacion')), status text NOT NULL CHECK(status IN ('en_curso','exitoso','bloqueado','fallido')), attempts integer NOT NULL DEFAULT 1, result jsonb, error_code text, actor_id uuid, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz, UNIQUE(job_code,run_key));
GRANT ALL ON public.job_runs TO service_role;
ALTER TABLE public.job_runs ENABLE ROW LEVEL SECURITY;
CREATE INDEX job_runs_started_idx ON public.job_runs(job_code,started_at DESC);

CREATE TABLE public.email_outbox (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dedupe_key text NOT NULL UNIQUE, recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, event_code text NOT NULL, resource_id uuid, status text NOT NULL DEFAULT 'retenido' CHECK(status IN ('retenido','pendiente','enviando','enviado','fallido','omitido')), attempts integer NOT NULL DEFAULT 0, last_error text CHECK(length(last_error)<=200), next_attempt_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz);
GRANT ALL ON public.email_outbox TO service_role;
ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
CREATE INDEX email_outbox_due_idx ON public.email_outbox(status,next_attempt_at);

-- Every internal notification may produce at most one e-mail (dedupe by notification). Held until channel and sender are approved.
CREATE OR REPLACE FUNCTION public.enqueue_email_from_notification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.email_outbox(dedupe_key,recipient_id,event_code,resource_id,status)
 VALUES('notif:'||NEW.id,NEW.recipient_id,NEW.event_code,NEW.resource_id,
  CASE WHEN public.decision_ok('email.sender') AND public.decision_ok('m2.alert_channels') AND COALESCE(public.decision_value('m2.alert_channels')->'channels','[]') ? 'correo' THEN 'pendiente' ELSE 'retenido' END)
 ON CONFLICT (dedupe_key) DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER notifications_email_outbox AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.enqueue_email_from_notification();

-- Idempotent run per job and local day; recovery is implicit because the alert core covers every milestone already inside its window.
CREATE OR REPLACE FUNCTION public.job_run_expiry_core(_actor uuid,_trigger text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.scheduled_jobs; k text; d text; rid uuid; res jsonb; zone text;
BEGIN
 SELECT * INTO j FROM public.scheduled_jobs WHERE code='m2.expiry_review';
 FOREACH d IN ARRAY j.required_decisions LOOP IF NOT public.decision_ok(d) THEN RETURN public.blocked(d); END IF; END LOOP;
 IF _trigger<>'manual' AND NOT j.enabled THEN RETURN jsonb_build_object('ok',false,'error','La tarea está deshabilitada.'); END IF;
 zone:=public.decision_value('m2.alert_timezone')->>'zone';
 k:=to_char((now() AT TIME ZONE zone)::date,'YYYY-MM-DD');
 INSERT INTO public.job_runs(job_code,run_key,trigger,status,actor_id) VALUES(j.code,k,_trigger,'en_curso',_actor)
 ON CONFLICT (job_code,run_key) DO UPDATE SET attempts=job_runs.attempts+1,status='en_curso',started_at=now(),finished_at=NULL,error_code=NULL
   WHERE job_runs.status IN ('fallido','bloqueado') AND job_runs.attempts<j.max_attempts
 RETURNING id INTO rid;
 IF rid IS NULL THEN RETURN jsonb_build_object('ok',true,'skipped',true,'runKey',k); END IF;
 BEGIN
  res:=public.m2_generate_alerts_core(_actor,(now() AT TIME ZONE zone)::date);
  UPDATE public.job_runs SET status=CASE WHEN (res->>'ok')::boolean THEN 'exitoso' ELSE 'bloqueado' END,result=res,finished_at=now() WHERE id=rid;
 EXCEPTION WHEN OTHERS THEN
  UPDATE public.job_runs SET status='fallido',error_code=SQLSTATE,finished_at=now() WHERE id=rid; res:=jsonb_build_object('ok',false,'error','La ejecución falló; quedó registrada para reintento.');
 END;
 PERFORM public.record_audit(_actor,'job.run','job_runs',rid,'changed');
 RETURN res||jsonb_build_object('runKey',k);
END $$;

CREATE OR REPLACE FUNCTION public.tr_jobs(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.scheduled_jobs; d text;
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'job.'||_action,'scheduled_jobs',NULL); END IF;
 IF _action='overview' THEN
  RETURN jsonb_build_object('ok',true,
   'jobs',COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'label',s.label,'enabled',s.enabled,'maxAttempts',s.max_attempts,'requires',s.required_decisions,
      'missing',(SELECT COALESCE(jsonb_agg(x),'[]') FROM unnest(s.required_decisions) x WHERE NOT public.decision_ok(x)),'updatedAt',s.updated_at)) FROM public.scheduled_jobs s),'[]'),
   'runs',COALESCE((SELECT jsonb_agg(jsonb_build_object('job',r.job_code,'runKey',r.run_key,'trigger',r.trigger,'status',r.status,'attempts',r.attempts,'created',r.result->'created','error',COALESCE(r.error_code,r.result->>'decision'),'startedAt',r.started_at,'finishedAt',r.finished_at) ORDER BY r.started_at DESC) FROM (SELECT * FROM public.job_runs ORDER BY started_at DESC LIMIT 30) r),'[]'),
   'outbox',COALESCE((SELECT jsonb_object_agg(status,n) FROM (SELECT status,count(*) n FROM public.email_outbox GROUP BY status) o),'{}'),
   'outboxErrors',COALESCE((SELECT jsonb_agg(jsonb_build_object('event',e.event_code,'status',e.status,'attempts',e.attempts,'error',e.last_error,'at',e.created_at)) FROM (SELECT * FROM public.email_outbox WHERE last_error IS NOT NULL ORDER BY created_at DESC LIMIT 20) e),'[]'),
   'emailReady',public.decision_ok('email.sender') AND public.decision_ok('m2.alert_channels'));
 ELSIF _action IN ('enable','disable') THEN
  SELECT * INTO j FROM public.scheduled_jobs WHERE code=_d->>'code'; IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Tarea inexistente.'); END IF;
  IF _action='enable' THEN FOREACH d IN ARRAY j.required_decisions LOOP IF NOT public.decision_ok(d) THEN RETURN public.blocked(d); END IF; END LOOP; END IF;
  UPDATE public.scheduled_jobs SET enabled=(_action='enable'),updated_by=auth.uid(),updated_at=now() WHERE code=j.code;
  PERFORM public.record_audit(auth.uid(),'job.'||_action,'scheduled_jobs',NULL,'changed'); RETURN jsonb_build_object('ok',true);
 ELSIF _action='run' THEN RETURN public.job_run_expiry_core(auth.uid(),'manual');
 ELSIF _action='release_held' THEN
  IF NOT (public.decision_ok('email.sender') AND public.decision_ok('m2.alert_channels')) THEN RETURN public.blocked('email.sender'); END IF;
  UPDATE public.email_outbox SET status='pendiente',next_attempt_at=now() WHERE status='retenido';
  PERFORM public.record_audit(auth.uid(),'email.release','email_outbox',NULL,'changed'); RETURN jsonb_build_object('ok',true);
 END IF;
 RETURN jsonb_build_object('ok',false,'error','Acción no válida.');
END $$;

-- Service-only helpers for the server e-mail dispatcher (claims a bounded batch; marks results without storing secrets or body).
CREATE OR REPLACE FUNCTION public.email_claim_batch(_limit integer) RETURNS TABLE(id uuid,recipient_id uuid,event_code text,resource_id uuid,attempts integer) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE public.email_outbox o SET status='enviando',attempts=o.attempts+1 WHERE o.id IN (SELECT x.id FROM public.email_outbox x WHERE x.status='pendiente' AND x.next_attempt_at<=now() ORDER BY x.created_at LIMIT LEAST(GREATEST(_limit,1),50) FOR UPDATE SKIP LOCKED)
 RETURNING o.id,o.recipient_id,o.event_code,o.resource_id,o.attempts $$;
CREATE OR REPLACE FUNCTION public.email_mark(_id uuid,_status text,_error text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _status NOT IN ('enviado','fallido','omitido','pendiente') THEN RAISE EXCEPTION 'estado inválido'; END IF;
 UPDATE public.email_outbox SET status=CASE WHEN _status='pendiente' AND attempts>=5 THEN 'fallido' ELSE _status END,last_error=left(_error,200),
  sent_at=CASE WHEN _status='enviado' THEN now() END,next_attempt_at=now()+make_interval(mins=>power(2,LEAST(attempts,8))::int) WHERE id=_id;
END $$;

REVOKE ALL ON FUNCTION public.enqueue_email_from_notification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.job_run_expiry_core(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.job_run_expiry_core(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.email_claim_batch(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_mark(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_claim_batch(integer), public.email_mark(uuid,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.tr_jobs(text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tr_jobs(text,jsonb) TO authenticated, service_role;