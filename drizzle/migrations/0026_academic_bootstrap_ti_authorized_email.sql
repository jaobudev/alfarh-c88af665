DO $$
DECLARE auth_text text:='Autorizo utilizar joterobu@estudiante.ibero.edu.co como correo exclusivo del administrador inicial de TI de AlfaRH. Realiza los ajustes necesarios en Lovable, conserva los controles de seguridad y las cuentas ficticias restantes. No publiques ni ejecutes pruebas integrales.';
 h text:=encode(sha256(convert_to('joterobu@estudiante.ibero.edu.co','UTF8')),'hex');
 v jsonb;
BEGIN
 UPDATE public.business_decisions
  SET value=value||jsonb_build_object('bootstrapTiEmailSha256',h,'bootstrapTiRole','ti','bootstrapTiSingleUse',true,'bootstrapTiAuthorizationDate','2026-12-04','allowedEmailDomain','alfarh.invalid')
  WHERE key='security.academic_exception' AND status='approved'
  RETURNING value INTO v;
 IF v IS NULL THEN RAISE EXCEPTION 'Academic exception not found'; END IF;
 INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label)
 VALUES('security.academic_exception',v,'00000000-0000-0000-0000-000000000000',
  'Autorización expresa Jair Otero 04/12/2026 21:16 UTC (texto literal): '||auth_text||' — docs/EXCEPCION-ACADEMICA.md','Jair Otero');
END $$;

-- Exact, normalized identity predicate. _role NULL = sign-in/profile creation.
CREATE OR REPLACE FUNCTION public.academic_identity_allowed(_email text,_role public.alfarh_role) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE e text:=lower(trim(coalesce(_email,''))); h text; is_bootstrap boolean; is_synthetic boolean;
BEGIN
 SELECT value->>'bootstrapTiEmailSha256' INTO h FROM public.business_decisions WHERE key='security.academic_exception' AND status='approved';
 is_bootstrap:=h IS NOT NULL AND e<>'' AND encode(sha256(convert_to(e,'UTF8')),'hex')=h;
 is_synthetic:=e ~ '^[a-z0-9._-]+@alfarh\.invalid$' AND e<>'admin.ti@alfarh.invalid';
 IF _role IS NULL THEN RETURN is_bootstrap OR is_synthetic; END IF;
 IF _role='ti' THEN RETURN is_bootstrap; END IF;
 RETURN is_synthetic;
END $$;
REVOKE ALL ON FUNCTION public.academic_identity_allowed(text,public.alfarh_role) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.academic_identity_allowed(text,public.alfarh_role) TO service_role;

CREATE OR REPLACE FUNCTION public.create_alfarh_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.academic_exception_active() AND NOT public.academic_identity_allowed(NEW.email,NULL) THEN
  RAISE EXCEPTION 'Academic identity not allowed';
 END IF;
 INSERT INTO public.profiles(id,display_name) VALUES(NEW.id,'Cuenta AlfaRH');
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.provision_identity(_user_id uuid,_role public.alfarh_role,_employee_id uuid,_display_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE identity_email text;
BEGIN
 IF NOT public.academic_exception_active() AND NOT public.decision_ok('security.activation_evidence') THEN
  RAISE EXCEPTION 'No approved academic exception or enterprise activation evidence';
 END IF;
 SELECT email INTO identity_email FROM auth.users WHERE id=_user_id;
 IF identity_email IS NULL THEN RAISE EXCEPTION 'Identity not found'; END IF;
 IF public.academic_exception_active() AND NOT public.academic_identity_allowed(identity_email,_role) THEN
  RAISE EXCEPTION 'Academic identity not allowed for role';
 END IF;
 IF _role IN ('empleado','jefe') AND _employee_id IS NULL THEN RAISE EXCEPTION 'Employee link required'; END IF;
 IF _role IN ('ti','rrhh','direccion') AND _employee_id IS NOT NULL THEN RAISE EXCEPTION 'This role cannot link an employee'; END IF;
 IF _employee_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee_id AND status='activo' AND (NOT public.academic_exception_active() OR synthetic)) THEN
  RAISE EXCEPTION 'Active synthetic employee required';
 END IF;
 IF length(trim(_display_name)) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Invalid display name'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||_user_id::text,0));
 IF _role='ti' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('identity:ti-single',0));
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti') THEN RAISE EXCEPTION 'single_ti_bootstrap'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id) THEN RAISE EXCEPTION 'One role per account; identity already provisioned'; END IF;
 IF _employee_id IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||_role::text||':'||_employee_id::text,0));
  IF EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.employee_id=_employee_id AND ur.role=_role) THEN
   RAISE EXCEPTION 'Duplicate role and employee';
  END IF;
 END IF;
 UPDATE public.profiles SET employee_id=_employee_id,display_name=trim(_display_name),access_enabled=true,must_change_password=true WHERE id=_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Identity profile not found'; END IF;
 INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_role);
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(NULL,'identity.provision','profiles',_user_id,'changed');
 INSERT INTO public.notifications(recipient_id,event_code,resource_id) VALUES(_user_id,CASE WHEN public.academic_exception_active() THEN 'account.academic_pending' ELSE 'account.security_pending' END,_user_id) ON CONFLICT DO NOTHING;
END $$;

-- Single-use manual TI bootstrap: atomic, reads current Auth identity (not the JWT), requires confirmed email.
CREATE OR REPLACE FUNCTION public.academic_bootstrap_ti(_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u record;
BEGIN
 IF NOT public.academic_exception_active() THEN RAISE EXCEPTION 'No active academic exception'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('identity:ti-single',0));
 SELECT email,email_confirmed_at INTO u FROM auth.users WHERE id=_user_id;
 IF u.email IS NULL OR u.email_confirmed_at IS NULL THEN RAISE EXCEPTION 'Identity not confirmed'; END IF;
 IF NOT public.academic_identity_allowed(u.email,'ti') THEN RAISE EXCEPTION 'Identity not authorized for bootstrap'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti' OR user_id=_user_id) THEN RAISE EXCEPTION 'single_ti_bootstrap'; END IF;
 PERFORM public.provision_identity(_user_id,'ti',NULL,'Administración TI');
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'identity.bootstrap_manual','profiles',_user_id,'changed');
END $$;
REVOKE ALL ON FUNCTION public.academic_bootstrap_ti(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.academic_bootstrap_ti(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.academic_role_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE emp uuid; em text;
BEGIN
 IF NOT public.academic_exception_active() THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND id IS DISTINCT FROM NEW.id) THEN RAISE EXCEPTION 'one_role_per_account'; END IF;
 IF NEW.role='ti' AND EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti' AND user_id<>NEW.user_id) THEN RAISE EXCEPTION 'single_ti_bootstrap'; END IF;
 SELECT email INTO em FROM auth.users WHERE id=NEW.user_id;
 IF NOT public.academic_identity_allowed(em,NEW.role) THEN RAISE EXCEPTION 'academic_identity_role_mismatch'; END IF;
 SELECT employee_id INTO emp FROM public.profiles WHERE id=NEW.user_id;
 IF emp IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||NEW.role::text||':'||emp::text,0));
  IF EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.employee_id=emp AND ur.role=NEW.role AND ur.user_id<>NEW.user_id) THEN RAISE EXCEPTION 'duplicate_role_employee'; END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.access_ready() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE enterprise boolean; academic boolean; em text; r public.alfarh_role;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND access_enabled AND NOT must_change_password) THEN RETURN false; END IF;
 IF (SELECT count(*) FROM public.business_decisions WHERE key IN ('security.lock_duration','security.password_policy','security.session_lifetime','security.mfa_roles','security.initial_password_change','security.account_creation') AND status='approved')<>6 THEN RETURN false; END IF;
 IF public.app_session_state(false)<>'valid' THEN RETURN false; END IF;
 IF public.mfa_required() AND COALESCE(auth.jwt()->>'aal','aal1')<>'aal2' THEN RETURN false; END IF;
 enterprise:=public.decision_ok('security.activation_evidence');
 IF enterprise THEN RETURN true; END IF;
 academic:=public.academic_data_ready();
 IF NOT academic THEN RETURN false; END IF;
 SELECT email INTO em FROM auth.users WHERE id=auth.uid();
 IF em IS NULL OR lower(em)<>lower(coalesce(auth.jwt()->>'email','')) THEN RETURN false; END IF;
 SELECT role INTO r FROM public.user_roles WHERE user_id=auth.uid() LIMIT 1;
 IF r IS NULL OR NOT public.academic_identity_allowed(em,r) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles p LEFT JOIN public.employees e ON e.id=p.employee_id WHERE p.id=auth.uid() AND p.employee_id IS NOT NULL AND NOT coalesce(e.synthetic,false)) THEN RETURN false; END IF;
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.security_status() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles; st text; enterprise boolean; academic boolean; u record;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501'; END IF;
 st:=public.app_session_state(true);
 SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
 SELECT email,email_confirmed_at INTO u FROM auth.users WHERE id=auth.uid();
 enterprise:=public.decision_ok('security.activation_evidence');
 academic:=public.academic_data_ready();
 RETURN jsonb_build_object(
  'session',st,
  'aal',COALESCE(auth.jwt()->>'aal','aal1'),
  'mfaRequired',public.mfa_required(),
  'mustChangePassword',COALESCE(p.must_change_password,true),
  'accessEnabled',COALESCE(p.access_enabled,false),
  'activationEvidence',(SELECT status FROM public.business_decisions WHERE key='security.activation_evidence'),
  'academicException',CASE WHEN public.academic_exception_active() THEN 'active' WHEN EXISTS(SELECT 1 FROM public.business_decisions WHERE key='security.academic_exception' AND value->>'revokedAt' IS NOT NULL) THEN 'revoked' ELSE 'pending' END,
  'accessBasis',CASE WHEN enterprise THEN 'enterprise_evidence' WHEN academic THEN 'academic_exception' ELSE 'none' END,
  'seg02Status','open',
  'bootstrapEligible',public.academic_exception_active() AND u.email_confirmed_at IS NOT NULL AND public.academic_identity_allowed(u.email,'ti') AND lower(u.email)=lower(coalesce(auth.jwt()->>'email','')) AND p.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid()) AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti'),
  'ready',public.access_ready()
 );
END $$;
REVOKE ALL ON FUNCTION public.security_status() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.security_status() TO authenticated,service_role;