ALTER TABLE public.business_decisions ADD COLUMN IF NOT EXISTS approver_label text;
ALTER TABLE public.decision_history ADD COLUMN IF NOT EXISTS approver_label text;
COMMENT ON COLUMN public.business_decisions.approver_label IS 'Aprobador humano cuando no tiene cuenta en el sistema; approved_by nulo-UUID indica aprobación externa registrada por operador.';

INSERT INTO public.business_decisions(key,label,module,status) VALUES
 ('security.initial_password_change','Cambio inicial obligatorio de contraseña','TR','pending'),
 ('security.account_creation','Creación de cuentas exclusiva de TI','TR','pending')
ON CONFLICT (key) DO NOTHING;

WITH v(key,value,ref) AS (VALUES
 ('security.password_policy','{"minimumLength":12,"requiredCharacters":[]}'::jsonb,'DEC-09.01'),
 ('security.lock_duration','{"failureThreshold":5,"lockMinutes":15}'::jsonb,'DEC-09.02'),
 ('security.session_lifetime','{"inactivityMinutes":15,"absoluteHours":8,"basis":"session_start"}'::jsonb,'DEC-09.03/04'),
 ('security.mfa_roles','{"roles":["ti","rrhh","jefe","direccion"],"method":"totp"}'::jsonb,'DEC-09.05'),
 ('security.initial_password_change','{"required":true,"beforeWorkAccess":true}'::jsonb,'DEC-09.06'),
 ('security.account_creation','{"exclusiveRole":"ti","bootstrap":"operator","initialAccounts":{"ti":1,"rrhh":1,"jefe":1,"direccion":1},"employees":"active"}'::jsonb,'DEC-09.07')
), upd AS (
 UPDATE public.business_decisions d SET status='approved',value=v.value,approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',evidence_reference=v.ref||' aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)'
 FROM v WHERE d.key=v.key RETURNING d.key,d.value,d.evidence_reference
)
INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label)
SELECT key,value,'00000000-0000-0000-0000-000000000000',evidence_reference,'Jair Otero' FROM upd;

CREATE TABLE public.auth_lockouts(
 identifier_hash text PRIMARY KEY CHECK (identifier_hash ~ '^[0-9a-f]{64}$'),
 failures integer NOT NULL DEFAULT 0,
 locked_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.auth_lockouts TO service_role;
ALTER TABLE public.auth_lockouts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.app_sessions(
 session_id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 started_at timestamptz NOT NULL DEFAULT now(),
 last_activity_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 revoke_reason text
);
CREATE INDEX app_sessions_user_idx ON public.app_sessions(user_id);
GRANT SELECT ON public.app_sessions TO authenticated;
GRANT ALL ON public.app_sessions TO service_role;
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_sessions_own ON public.app_sessions FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Login gate: atomic attempt reservation (row lock) so concurrent attempts cannot exceed the threshold.
CREATE OR REPLACE FUNCTION public.auth_login_begin(_identifier_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.auth_lockouts; cfg jsonb; threshold int; minutes int;
BEGIN
 SELECT value INTO cfg FROM public.business_decisions WHERE key='security.lock_duration' AND status='approved';
 IF cfg IS NULL THEN RETURN jsonb_build_object('allowed',false,'reason','policy'); END IF;
 threshold:=(cfg->>'failureThreshold')::int; minutes:=(cfg->>'lockMinutes')::int;
 INSERT INTO public.auth_lockouts(identifier_hash) VALUES(_identifier_hash) ON CONFLICT DO NOTHING;
 SELECT * INTO r FROM public.auth_lockouts WHERE identifier_hash=_identifier_hash FOR UPDATE;
 IF r.locked_until IS NOT NULL AND r.locked_until>now() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(NULL,'auth.login','auth','locked');
  RETURN jsonb_build_object('allowed',false,'reason','locked');
 END IF;
 IF r.locked_until IS NOT NULL THEN r.failures:=0; END IF;
 r.failures:=r.failures+1;
 UPDATE public.auth_lockouts SET failures=CASE WHEN r.failures>=threshold THEN 0 ELSE r.failures END,
  locked_until=CASE WHEN r.failures>=threshold THEN now()+make_interval(mins=>minutes) ELSE NULL END, updated_at=now()
 WHERE identifier_hash=_identifier_hash;
 RETURN jsonb_build_object('allowed',true);
END $$;

CREATE OR REPLACE FUNCTION public.auth_login_finish(_identifier_hash text,_user_id uuid,_session_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _user_id IS NULL THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(NULL,'auth.login','auth','failed');
  RETURN;
 END IF;
 UPDATE public.auth_lockouts SET failures=0,locked_until=NULL,updated_at=now() WHERE identifier_hash=_identifier_hash;
 INSERT INTO public.app_sessions(session_id,user_id) VALUES(_session_id,_user_id);
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'auth.login','app_sessions',_session_id,'allowed');
END $$;

CREATE OR REPLACE FUNCTION public.app_session_state(_touch boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid; s public.app_sessions; cfg jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RETURN 'none'; END IF;
 BEGIN sid:=(auth.jwt()->>'session_id')::uuid; EXCEPTION WHEN others THEN RETURN 'none'; END;
 IF sid IS NULL THEN RETURN 'none'; END IF;
 SELECT value INTO cfg FROM public.business_decisions WHERE key='security.session_lifetime' AND status='approved';
 IF cfg IS NULL THEN RETURN 'policy'; END IF;
 IF _touch THEN SELECT * INTO s FROM public.app_sessions WHERE session_id=sid AND user_id=auth.uid() FOR UPDATE;
 ELSE SELECT * INTO s FROM public.app_sessions WHERE session_id=sid AND user_id=auth.uid(); END IF;
 IF NOT FOUND THEN RETURN 'unregistered'; END IF;
 IF s.revoked_at IS NOT NULL THEN RETURN 'revoked'; END IF;
 IF s.started_at < now()-make_interval(hours=>(cfg->>'absoluteHours')::int) THEN
  IF _touch THEN UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='absolute' WHERE session_id=sid;
   INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'session.expire_absolute','app_sessions',sid,'denied'); END IF;
  RETURN 'expired_absolute';
 END IF;
 IF s.last_activity_at < now()-make_interval(mins=>(cfg->>'inactivityMinutes')::int) THEN
  IF _touch THEN UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='inactivity' WHERE session_id=sid;
   INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'session.expire_inactivity','app_sessions',sid,'denied'); END IF;
  RETURN 'expired_inactivity';
 END IF;
 IF _touch THEN UPDATE public.app_sessions SET last_activity_at=now() WHERE session_id=sid; END IF;
 RETURN 'valid';
END $$;

CREATE OR REPLACE FUNCTION public.app_session_touch() RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.app_session_state(true) $$;

CREATE OR REPLACE FUNCTION public.app_session_revoke() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid;
BEGIN
 BEGIN sid:=(auth.jwt()->>'session_id')::uuid; EXCEPTION WHEN others THEN RETURN false; END;
 UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='logout' WHERE session_id=sid AND user_id=auth.uid() AND revoked_at IS NULL;
 IF FOUND THEN INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'auth.logout','app_sessions',sid,'changed'); END IF;
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.mfa_required() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles r, public.business_decisions d
  WHERE r.user_id=auth.uid() AND d.key='security.mfa_roles' AND d.status='approved' AND (d.value->'roles') ? r.role::text)
$$;

CREATE OR REPLACE FUNCTION public.access_ready() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND access_enabled AND NOT must_change_password) THEN RETURN false; END IF;
 IF (SELECT count(*) FROM public.business_decisions WHERE key IN ('security.lock_duration','security.password_policy','security.session_lifetime','security.mfa_roles','security.initial_password_change','security.account_creation','security.activation_evidence') AND status='approved')<>7 THEN RETURN false; END IF;
 IF public.app_session_state(false)<>'valid' THEN RETURN false; END IF;
 IF public.mfa_required() AND COALESCE(auth.jwt()->>'aal','aal1')<>'aal2' THEN RETURN false; END IF;
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.security_status() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles; st text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501'; END IF;
 st:=public.app_session_state(true);
 SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
 RETURN jsonb_build_object('session',st,'aal',COALESCE(auth.jwt()->>'aal','aal1'),'mfaRequired',public.mfa_required(),
  'mustChangePassword',COALESCE(p.must_change_password,true),'accessEnabled',COALESCE(p.access_enabled,false),
  'activationEvidence',(SELECT status FROM public.business_decisions WHERE key='security.activation_evidence'),
  'ready',public.access_ready());
END $$;

CREATE OR REPLACE FUNCTION public.complete_initial_password_change(_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.profiles SET must_change_password=false WHERE id=_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Identity not found'; END IF;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'auth.password_change','profiles',_user_id,'changed');
END $$;

CREATE OR REPLACE FUNCTION public.record_audit(_actor uuid,_action text,_resource text,_resource_id uuid,_outcome text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,_action,_resource,_resource_id,_outcome)
$$;

-- M1 write use cases (RRHH only, requires full access readiness). Contract type / extra required fields stay out until m1 decisions are approved.
CREATE OR REPLACE FUNCTION public.m1_validate_employee(_d jsonb) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE hire date; term date;
BEGIN
 IF coalesce(trim(_d->>'code'),'')='' OR length(_d->>'code')>20 THEN RETURN 'code'; END IF;
 IF coalesce(_d->>'documentType','') NOT IN ('CC','CE','PA','TI','PPT') THEN RETURN 'documentType'; END IF;
 IF coalesce(_d->>'documentNumber','') !~ '^[A-Za-z0-9]{4,20}$' THEN RETURN 'documentNumber'; END IF;
 IF length(trim(coalesce(_d->>'displayName','')))<1 OR length(_d->>'displayName')>160 THEN RETURN 'displayName'; END IF;
 BEGIN hire:=(_d->>'hireDate')::date; term:=NULLIF(_d->>'terminationDate','')::date; EXCEPTION WHEN others THEN RETURN 'dates'; END;
 IF hire IS NULL OR hire>CURRENT_DATE OR (term IS NOT NULL AND term<hire) THEN RETURN 'dates'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.sites WHERE code=_d->>'siteCode') THEN RETURN 'siteCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.positions p JOIN public.areas a ON a.id=p.area_id WHERE p.code=_d->>'positionCode' AND a.code=_d->>'areaCode') THEN RETURN 'positionCode'; END IF;
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.m1_upsert_employee(_id uuid,_d jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE err text; new_id uuid; term date;
BEGIN
 IF NOT public.access_ready() OR NOT public.has_role(auth.uid(),'rrhh') THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.write','employees',_id,'denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 err:=public.m1_validate_employee(_d);
 IF err IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error',err); END IF;
 term:=NULLIF(_d->>'terminationDate','')::date;
 IF EXISTS(SELECT 1 FROM public.employees WHERE ((document_type=_d->>'documentType' AND document_number=_d->>'documentNumber') OR code=_d->>'code') AND id IS DISTINCT FROM _id) THEN
  RETURN jsonb_build_object('ok',false,'error','duplicate');
 END IF;
 IF _id IS NULL THEN
  INSERT INTO public.employees(code,document_type,document_number,display_name,site_id,area_id,position_id,hire_date,termination_date,status)
  SELECT _d->>'code',_d->>'documentType',_d->>'documentNumber',trim(_d->>'displayName'),s.id,a.id,p.id,(_d->>'hireDate')::date,term,CASE WHEN term IS NULL THEN 'activo' ELSE 'retirado' END
  FROM public.sites s, public.areas a JOIN public.positions p ON p.area_id=a.id WHERE s.code=_d->>'siteCode' AND a.code=_d->>'areaCode' AND p.code=_d->>'positionCode'
  RETURNING id INTO new_id;
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.create','employees',new_id,'changed');
 ELSE
  UPDATE public.employees e SET display_name=trim(_d->>'displayName'),site_id=s.id,area_id=a.id,position_id=p.id,hire_date=(_d->>'hireDate')::date,termination_date=term,status=CASE WHEN term IS NULL THEN 'activo' ELSE 'retirado' END
  FROM public.sites s, public.areas a JOIN public.positions p ON p.area_id=a.id
  WHERE e.id=_id AND s.code=_d->>'siteCode' AND a.code=_d->>'areaCode' AND p.code=_d->>'positionCode' RETURNING e.id INTO new_id;
  IF new_id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF;
 END IF;
 RETURN jsonb_build_object('ok',true,'id',new_id);
END $$;

CREATE OR REPLACE FUNCTION public.m1_import_batch(_idempotency_key text,_rows jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior public.import_batches; r jsonb; i int:=0; res jsonb; results jsonb:='[]'::jsonb; ok int:=0; bad int:=0;
BEGIN
 IF NOT public.access_ready() OR NOT public.has_role(auth.uid(),'rrhh') THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employee.import','import_batches','denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 IF _idempotency_key !~ '^[A-Za-z0-9_-]{8,80}$' OR jsonb_typeof(_rows)<>'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 100 THEN
  RETURN jsonb_build_object('ok',false,'error','invalid_batch');
 END IF;
 SELECT * INTO prior FROM public.import_batches WHERE idempotency_key=_idempotency_key;
 IF FOUND THEN RETURN jsonb_build_object('ok',true,'replayed',true,'accepted',prior.accepted,'rejected',prior.rejected,'rows','[]'::jsonb); END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
  i:=i+1;
  BEGIN
   res:=public.m1_upsert_employee(NULL,r);
  EXCEPTION WHEN others THEN res:=jsonb_build_object('ok',false,'error','invalid');
  END;
  IF (res->>'ok')::boolean THEN ok:=ok+1; ELSE bad:=bad+1; END IF;
  results:=results||jsonb_build_object('row',i,'ok',(res->>'ok')::boolean,'error',res->>'error');
 END LOOP;
 INSERT INTO public.import_batches(actor_id,idempotency_key,accepted,rejected) VALUES(auth.uid(),_idempotency_key,ok,bad);
 INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employee.import','import_batches','changed');
 RETURN jsonb_build_object('ok',true,'replayed',false,'accepted',ok,'rejected',bad,'rows',results);
END $$;

DROP TRIGGER IF EXISTS employees_movement ON public.employees;
CREATE TRIGGER employees_movement AFTER UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.record_employee_movement();

REVOKE EXECUTE ON FUNCTION public.auth_login_begin(text), public.auth_login_finish(text,uuid,uuid), public.complete_initial_password_change(uuid), public.record_audit(uuid,text,text,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_login_begin(text), public.auth_login_finish(text,uuid,uuid), public.complete_initial_password_change(uuid), public.record_audit(uuid,text,text,uuid,text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.app_session_state(boolean), public.app_session_touch(), public.app_session_revoke(), public.mfa_required(), public.access_ready(), public.security_status(), public.m1_validate_employee(jsonb), public.m1_upsert_employee(uuid,jsonb), public.m1_import_batch(text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_session_touch(), public.app_session_revoke(), public.security_status(), public.m1_upsert_employee(uuid,jsonb), public.m1_import_batch(text,jsonb), public.access_ready(), public.mfa_required(), public.app_session_state(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_session_state(boolean), public.app_session_touch(), public.app_session_revoke(), public.mfa_required(), public.access_ready(), public.security_status(), public.m1_validate_employee(jsonb), public.m1_upsert_employee(uuid,jsonb), public.m1_import_batch(text,jsonb) TO service_role;