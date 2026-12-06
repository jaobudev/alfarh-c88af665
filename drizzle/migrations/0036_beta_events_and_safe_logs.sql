ALTER TABLE public.audit_events ADD COLUMN category text NOT NULL DEFAULT 'funcional' CHECK(category IN ('funcional','tecnico','error')),ADD COLUMN severity text NOT NULL DEFAULT 'info' CHECK(severity IN ('info','warning','error')),ADD COLUMN correlation_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE INDEX audit_events_filter_recent ON public.audit_events(category,recorded_at DESC);
CREATE INDEX audit_events_resource_recent ON public.audit_events(resource,recorded_at DESC);
CREATE OR REPLACE FUNCTION public.beta_notify(_recipient uuid,_event text,_resource uuid,_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE nid uuid:=gen_random_uuid(); BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_recipient AND access_enabled) THEN RETURN;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_key||_recipient::text,0));
 IF EXISTS(SELECT 1 FROM public.notification_delivery_keys WHERE key=_key||':'||_recipient::text) THEN RETURN; END IF;
 IF _event NOT IN ('support.updated','evaluation.scheduled') AND EXISTS(SELECT 1 FROM public.notifications n WHERE n.recipient_id=_recipient AND n.event_code=_event AND n.resource_id IS NOT DISTINCT FROM _resource AND NOT EXISTS(SELECT 1 FROM public.notification_delivery_keys k WHERE k.notification_id=n.id)) THEN RETURN; END IF;
 INSERT INTO public.notifications(id,recipient_id,event_code,resource_id) VALUES(nid,_recipient,_event,_resource);
 INSERT INTO public.notification_delivery_keys(key,notification_id) VALUES(_key||':'||_recipient::text,nid);
END $$;
CREATE OR REPLACE FUNCTION public.beta_workflow_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r uuid; event text; resource uuid; employee uuid; BEGIN
 IF NOT public.academic_exception_active() AND NOT public.decision_ok('security.activation_evidence') THEN RETURN NEW; END IF;
 resource:=NEW.id;
 IF TG_TABLE_NAME='novelties' THEN
  employee:=NEW.employee_id;
  IF TG_OP='INSERT' AND NEW.state='radicada' THEN event:='novelty.submitted';
  ELSIF TG_OP='UPDATE' AND NEW.state IS DISTINCT FROM OLD.state THEN event:='novelty.'||NEW.state; ELSE RETURN NEW; END IF;
 ELSIF TG_TABLE_NAME='vacation_requests' THEN
  employee:=NEW.employee_id;
  IF TG_OP='INSERT' AND NEW.state='radicada' THEN event:='vacation.submitted';
  ELSIF TG_OP='UPDATE' AND NEW.signed_version_id IS DISTINCT FROM OLD.signed_version_id AND NEW.signed_version_id IS NOT NULL AND NEW.signed_verified_at IS NULL THEN event:='vacation.signed_pending';
  ELSIF TG_OP='UPDATE' AND NEW.state IS DISTINCT FROM OLD.state THEN event:='vacation.'||NEW.state; ELSE RETURN NEW; END IF;
 ELSIF TG_TABLE_NAME='evaluations' THEN
  employee:=NEW.employee_id;
  IF TG_OP='INSERT' THEN event:='evaluation.scheduled';
  ELSIF NEW.published_at IS NOT NULL AND OLD.published_at IS NULL THEN event:='evaluation.published';
  ELSIF NEW.submitted_at IS NOT NULL AND OLD.submitted_at IS NULL THEN event:='evaluation.completed';ELSE RETURN NEW; END IF;
  IF event='evaluation.scheduled' THEN PERFORM public.beta_notify(NEW.evaluator_id,event,resource,event||':'||resource::text); END IF;
 END IF;
 IF event IS NULL THEN RETURN NEW; END IF;
 IF event IN ('novelty.submitted','vacation.submitted','vacation.signed_pending','evaluation.completed') THEN
  FOR r IN SELECT user_id FROM public.user_roles WHERE role='rrhh' UNION SELECT a.manager_user_id FROM public.assignments a WHERE a.employee_id=employee AND a.starts_on<=CURRENT_DATE AND (a.ends_on IS NULL OR a.ends_on>=CURRENT_DATE) AND event<>'vacation.signed_pending' LOOP
   PERFORM public.beta_notify(r,event,resource,event||':'||resource::text);
  END LOOP;
 END IF;
 IF event NOT IN ('evaluation.completed','vacation.signed_pending','novelty.submitted','vacation.submitted') THEN
  FOR r IN SELECT id FROM public.profiles WHERE employee_id=employee LOOP PERFORM public.beta_notify(r,event,resource,event||':'||resource::text); END LOOP;
 END IF;
 RETURN NEW; END $$;
CREATE TRIGGER beta_novelty_notice AFTER INSERT OR UPDATE ON public.novelties FOR EACH ROW EXECUTE FUNCTION public.beta_workflow_notice();
CREATE TRIGGER beta_vacation_notice AFTER INSERT OR UPDATE ON public.vacation_requests FOR EACH ROW EXECUTE FUNCTION public.beta_workflow_notice();
CREATE TRIGGER beta_evaluation_notice AFTER INSERT OR UPDATE ON public.evaluations FOR EACH ROW EXECUTE FUNCTION public.beta_workflow_notice();
CREATE OR REPLACE FUNCTION public.beta_review_pending_work() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v record; r uuid; count_req integer:=0; BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('ti')) THEN RETURN public.denied(auth.uid(),'jobs.pending','notifications',NULL); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('beta_pending_review:'||CURRENT_DATE::text,0));
 FOR v IN SELECT id FROM public.vacation_requests WHERE state='aprobada' AND ends_on<CURRENT_DATE LOOP
  FOR r IN SELECT user_id FROM public.user_roles WHERE role='rrhh' LOOP PERFORM public.beta_notify(r,'vacation.enjoyment_pending',v.id,'vacation.enjoyment_pending:'||v.id::text); END LOOP;count_req:=count_req+1;
 END LOOP;
 PERFORM public.record_audit(auth.uid(),'jobs.pending','notifications',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'requests',count_req,'reviewDate',CURRENT_DATE); END $$;
CREATE OR REPLACE FUNCTION public.beta_log_rows(_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE page integer:=greatest(1,coalesce((_d->>'page')::integer,1));sz integer:=least(200,greatest(1,coalesce((_d->>'pageSize')::integer,25)));BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'logs.read','audit',NULL); END IF;
 RETURN (WITH filtered AS (SELECT a.id,a.action,a.resource,a.outcome,a.recorded_at AS at,a.category,a.severity,a.correlation_id AS correlation,coalesce(p.display_name,'Sistema') AS actor FROM public.audit_events a LEFT JOIN public.profiles p ON p.id=a.actor_id WHERE (nullif(_d->>'from','') IS NULL OR a.recorded_at::date>=(_d->>'from')::date) AND (nullif(_d->>'to','') IS NULL OR a.recorded_at::date<=(_d->>'to')::date) AND (coalesce(_d->>'category','')='' OR a.category=_d->>'category') AND (coalesce(_d->>'severity','')='' OR a.severity=_d->>'severity') AND (coalesce(_d->>'action','')='' OR a.action ILIKE '%'||left(_d->>'action',80)||'%') AND (coalesce(_d->>'outcome','')='' OR a.outcome=_d->>'outcome')) SELECT jsonb_build_object('ok',true,'total',(SELECT count(*) FROM filtered),'items',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY id DESC),'[]') FROM (SELECT * FROM filtered ORDER BY id DESC LIMIT sz OFFSET (page-1)*sz)t)));
END $$;
CREATE OR REPLACE FUNCTION public.beta_record_error(_operation text,_code text,_correlation uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.access_ready() OR _operation !~ '^[a-z][a-z0-9_.]{1,80}$' OR _code !~ '^[A-Z0-9]{5}$' THEN RETURN; END IF;
 INSERT INTO public.audit_events(actor_id,action,resource,outcome,category,severity,correlation_id) VALUES(auth.uid(),_operation,'operation',_code,'error','error',_correlation);END $$;
REVOKE ALL ON FUNCTION public.beta_workflow_notice() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.beta_log_rows(jsonb),public.beta_record_error(text,text,uuid),public.beta_review_pending_work() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_log_rows(jsonb),public.beta_record_error(text,text,uuid),public.beta_review_pending_work() TO authenticated,service_role;