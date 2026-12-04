DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.employees WHERE NOT synthetic) THEN
  RAISE EXCEPTION 'Academic exception requires synthetic employees only';
 END IF;
 IF EXISTS(SELECT 1 FROM auth.users WHERE lower(coalesce(email,'')) NOT LIKE '%@alfarh.invalid') THEN
  RAISE EXCEPTION 'Academic exception requires synthetic Auth identities only';
 END IF;
END $$;

WITH granted AS (
 INSERT INTO public.business_decisions(key,label,module,value,status,approved_by,approved_at,approver_label,evidence_reference)
 VALUES(
  'security.academic_exception',
  'Excepción académica temporal y revocable del riesgo residual SEG-02',
  'TR',
  '{
   "scope":"academic_synthetic_only",
   "riskAccepted":true,
   "risk":"Auth directo no tiene acreditado el bloqueo por cuenta al quinto fallo durante 15 minutos",
   "seg02Status":"open",
   "temporary":true,
   "validUntil":null,
   "endsOn":"revocation_or_academic_end",
   "revocable":true,
   "revokedAt":null,
   "syntheticOnly":true,
   "allowedEmailDomain":"alfarh.invalid",
   "externalEmail":false,
   "enterpriseActivation":false,
   "authorizedTwoAccountsFor":"ALFA-176",
   "authorizationDate":"2026-12-04",
   "authorization":"Autorizo la habilitación controlada del entorno académico de AlfaRH, aceptando temporalmente el riesgo residual de SEG-02 exclusivamente para datos ficticios. Conserva todos los controles de seguridad implementados, registra formalmente la excepción sin declarar resuelto SEG-02, refuerza la autenticación sin costos adicionales, prepara y crea las cuentas mediante un procedimiento seguro. Para ALFA-176 autorizo dos cuentas independientes. Entrega las credenciales de forma segura. No contrates servicios, no migres la base de datos, no publiques ni ejecutes todavía las pruebas integrales."
  }'::jsonb,
  'approved',
  '00000000-0000-0000-0000-000000000000',
  now(),
  'Jair Otero',
  'Autorización expresa Jair Otero 04/12/2026 20:42 UTC; docs/EXCEPCION-ACADEMICA.md'
 )
 ON CONFLICT (key) DO NOTHING
 RETURNING key,value,approved_by,evidence_reference,approver_label
)
INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label)
SELECT key,value,approved_by,evidence_reference,approver_label FROM granted;

CREATE OR REPLACE FUNCTION public.academic_exception_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(
  SELECT 1 FROM public.business_decisions
  WHERE key='security.academic_exception' AND status='approved'
   AND value->>'scope'='academic_synthetic_only'
   AND coalesce((value->>'riskAccepted')::boolean,false)
   AND value->>'seg02Status'='open'
   AND coalesce((value->>'syntheticOnly')::boolean,false)
   AND value->>'revokedAt' IS NULL
 )
$$;

CREATE OR REPLACE FUNCTION public.academic_data_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.academic_exception_active() AND NOT EXISTS(SELECT 1 FROM public.employees WHERE NOT synthetic)
$$;

CREATE OR REPLACE FUNCTION public.access_ready() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE enterprise boolean; academic boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND access_enabled AND NOT must_change_password) THEN RETURN false; END IF;
 IF (SELECT count(*) FROM public.business_decisions WHERE key IN ('security.lock_duration','security.password_policy','security.session_lifetime','security.mfa_roles','security.initial_password_change','security.account_creation') AND status='approved')<>6 THEN RETURN false; END IF;
 IF public.app_session_state(false)<>'valid' THEN RETURN false; END IF;
 IF public.mfa_required() AND COALESCE(auth.jwt()->>'aal','aal1')<>'aal2' THEN RETURN false; END IF;
 enterprise:=public.decision_ok('security.activation_evidence');
 IF enterprise THEN RETURN true; END IF;
 academic:=public.academic_data_ready();
 IF NOT academic THEN RETURN false; END IF;
 IF lower(coalesce(auth.jwt()->>'email','')) NOT LIKE '%@alfarh.invalid' THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles p LEFT JOIN public.employees e ON e.id=p.employee_id WHERE p.id=auth.uid() AND p.employee_id IS NOT NULL AND NOT coalesce(e.synthetic,false)) THEN RETURN false; END IF;
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.security_status() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles; st text; enterprise boolean; academic boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501'; END IF;
 st:=public.app_session_state(true);
 SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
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
  'ready',public.access_ready()
 );
END $$;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_employee_id_key;
CREATE INDEX IF NOT EXISTS profiles_employee_idx ON public.profiles(employee_id);

CREATE OR REPLACE FUNCTION public.create_alfarh_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.academic_exception_active() AND lower(coalesce(NEW.email,'')) NOT LIKE '%@alfarh.invalid' THEN
  RAISE EXCEPTION 'Academic identities must use @alfarh.invalid';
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
 IF public.academic_exception_active() AND lower(identity_email) NOT LIKE '%@alfarh.invalid' THEN
  RAISE EXCEPTION 'Academic identities must use @alfarh.invalid';
 END IF;
 IF _role IN ('empleado','jefe') AND _employee_id IS NULL THEN RAISE EXCEPTION 'Employee link required'; END IF;
 IF _role IN ('ti','rrhh','direccion') AND _employee_id IS NOT NULL THEN RAISE EXCEPTION 'This role cannot link an employee'; END IF;
 IF _employee_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee_id AND status='activo' AND (NOT public.academic_exception_active() OR synthetic)) THEN
  RAISE EXCEPTION 'Active synthetic employee required';
 END IF;
 IF length(trim(_display_name)) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Invalid display name'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||_user_id::text,0));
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

CREATE OR REPLACE FUNCTION public.academic_employee_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.academic_exception_active() THEN
  IF NEW.synthetic IS NOT TRUE OR NEW.code !~ '^(ALFA|QA)-[A-Za-z0-9-]{1,16}$' OR NEW.document_number !~ '^FICTICIO-[A-Za-z0-9-]{1,11}$' THEN
   RAISE EXCEPTION 'academic_synthetic_only';
  END IF;
  IF TG_OP='UPDATE' AND OLD.synthetic IS NOT TRUE THEN RAISE EXCEPTION 'academic_synthetic_only'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS academic_employee_guard ON public.employees;
CREATE TRIGGER academic_employee_guard BEFORE INSERT OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.academic_employee_guard();

CREATE OR REPLACE FUNCTION public.academic_related_employee_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.academic_exception_active() OR NEW.employee_id IS NULL THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=NEW.employee_id AND synthetic) THEN RAISE EXCEPTION 'academic_synthetic_only'; END IF;
 IF TG_TABLE_NAME='academic_evaluations' AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=NEW.evaluator_employee_id AND synthetic) THEN RAISE EXCEPTION 'academic_synthetic_only'; END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['profiles','assignments','employee_sensitive','employee_movements','employee_work_schedules','document_records','document_applicability','vacation_requests','vacation_movements','novelty_requests','novelties','evaluations','academic_evaluations','academic_notifications','salary_certificate_authorizations','justified_exceptions'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS academic_related_guard ON public.%I',t);
  EXECUTE format('CREATE TRIGGER academic_related_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.academic_related_employee_guard()',t);
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.academic_role_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE emp uuid;
BEGIN
 IF NOT public.academic_exception_active() THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND id IS DISTINCT FROM NEW.id) THEN RAISE EXCEPTION 'one_role_per_account'; END IF;
 SELECT employee_id INTO emp FROM public.profiles WHERE id=NEW.user_id;
 IF emp IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||NEW.role::text||':'||emp::text,0));
  IF EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.employee_id=emp AND ur.role=NEW.role AND ur.user_id<>NEW.user_id) THEN RAISE EXCEPTION 'duplicate_role_employee'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS academic_role_guard ON public.user_roles;
CREATE TRIGGER academic_role_guard BEFORE INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.academic_role_guard();

CREATE OR REPLACE FUNCTION public.m1_validate_employee(_d jsonb) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE hire date; term date; st text:=coalesce(_d->>'status',''); academic boolean:=public.academic_exception_active();
BEGIN
 IF academic THEN
  IF coalesce(trim(_d->>'code'),'') !~ '^(ALFA|QA)-[A-Za-z0-9-]{1,16}$' THEN RETURN 'code'; END IF;
  IF coalesce(_d->>'documentType','') NOT IN (SELECT code FROM public.catalogs WHERE kind='document_type' AND (NOT synthetic OR code='PRUEBA')) THEN RETURN 'documentType'; END IF;
  IF coalesce(_d->>'documentNumber','') !~ '^FICTICIO-[A-Za-z0-9-]{1,11}$' THEN RETURN 'documentNumber'; END IF;
 ELSE
  IF coalesce(trim(_d->>'code'),'') !~ '^[A-Za-z0-9-]{1,20}$' THEN RETURN 'code'; END IF;
  IF coalesce(_d->>'documentType','') NOT IN (SELECT code FROM public.catalogs WHERE kind='document_type' AND NOT synthetic) THEN RETURN 'documentType'; END IF;
  IF coalesce(_d->>'documentNumber','') !~ '^[A-Za-z0-9]{4,20}$' THEN RETURN 'documentNumber'; END IF;
 END IF;
 IF length(trim(coalesce(_d->>'givenNames',''))) NOT BETWEEN 1 AND 80 THEN RETURN 'givenNames'; END IF;
 IF length(trim(coalesce(_d->>'familyNames',''))) NOT BETWEEN 1 AND 80 THEN RETURN 'familyNames'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.sites WHERE code=_d->>'siteCode') THEN RETURN 'siteCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.areas WHERE code=_d->>'areaCode') THEN RETURN 'areaCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.positions p JOIN public.areas a ON a.id=p.area_id WHERE p.code=_d->>'positionCode' AND a.code=_d->>'areaCode') THEN RETURN 'positionCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.catalogs WHERE kind='contract' AND NOT synthetic AND code=_d->>'contractType') THEN RETURN 'contractType'; END IF;
 IF st NOT IN ('activo','retirado') THEN RETURN 'status'; END IF;
 BEGIN hire:=NULLIF(_d->>'hireDate','')::date; term:=NULLIF(_d->>'terminationDate','')::date; EXCEPTION WHEN others THEN RETURN 'dates'; END;
 IF hire IS NULL OR hire>CURRENT_DATE OR (term IS NOT NULL AND term<hire) THEN RETURN 'dates'; END IF;
 IF st='activo' AND term IS NOT NULL THEN RETURN 'dates'; END IF;
 IF st='retirado' AND term IS NULL THEN RETURN 'terminationRequired'; END IF;
 IF coalesce(_d->>'managerCode','')='' THEN
  IF NOT EXISTS(SELECT 1 FROM public.positions p WHERE p.code=_d->>'positionCode' AND p.top_hierarchy) THEN RETURN 'managerRequired'; END IF;
 ELSE
  IF trim(_d->>'managerCode')=trim(_d->>'code') THEN RETURN 'managerSelf'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE code=trim(_d->>'managerCode')) THEN RETURN 'managerCode'; END IF;
 END IF;
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.m1_apply_employee(_actor uuid,_id uuid,_d jsonb,_synthetic boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE err text; rid uuid; s uuid; a uuid; p uuid; c uuid; m uuid; term date;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('m1_employee_writes',0));
 PERFORM set_config('alfarh.actor',coalesce(_actor::text,''),true);
 IF public.academic_exception_active() AND NOT _synthetic THEN RETURN jsonb_build_object('ok',false,'error','academic_synthetic_required'); END IF;
 err:=public.m1_validate_employee(_d);
 IF err IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error',err); END IF;
 IF _id IS NOT NULL THEN PERFORM 1 FROM public.employees WHERE id=_id FOR UPDATE; IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF; END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE code=trim(_d->>'code') AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_code'); END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE document_type=_d->>'documentType' AND document_number=_d->>'documentNumber' AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document'); END IF;
 SELECT id INTO s FROM public.sites WHERE code=_d->>'siteCode';
 SELECT a2.id,p2.id INTO a,p FROM public.areas a2 JOIN public.positions p2 ON p2.area_id=a2.id WHERE a2.code=_d->>'areaCode' AND p2.code=_d->>'positionCode';
 SELECT id INTO c FROM public.catalogs WHERE kind='contract' AND NOT synthetic AND code=_d->>'contractType';
 SELECT id INTO m FROM public.employees WHERE code=NULLIF(trim(_d->>'managerCode'),'');
 term:=NULLIF(_d->>'terminationDate','')::date;
 BEGIN
  IF _id IS NULL THEN
   INSERT INTO public.employees(code,document_type,document_number,display_name,given_names,family_names,site_id,area_id,position_id,contract_type_id,hire_date,termination_date,status,synthetic,manager_employee_id)
   VALUES(trim(_d->>'code'),_d->>'documentType',_d->>'documentNumber','-',trim(_d->>'givenNames'),trim(_d->>'familyNames'),s,a,p,c,(_d->>'hireDate')::date,term,_d->>'status',_synthetic,m) RETURNING id INTO rid;
   INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,'employee.create','employees',rid,'changed');
  ELSE
   UPDATE public.employees SET code=trim(_d->>'code'),document_type=_d->>'documentType',document_number=_d->>'documentNumber',given_names=trim(_d->>'givenNames'),family_names=trim(_d->>'familyNames'),site_id=s,area_id=a,position_id=p,contract_type_id=c,hire_date=(_d->>'hireDate')::date,termination_date=term,status=_d->>'status',manager_employee_id=m WHERE id=_id RETURNING id INTO rid;
  END IF;
 EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document');
  WHEN check_violation THEN RETURN jsonb_build_object('ok',false,'error',CASE WHEN SQLERRM IN ('manager_cycle','manager_self','manager_required') THEN SQLERRM ELSE 'invalid' END);
 END;
 RETURN jsonb_build_object('ok',true,'id',rid);
END $$;

CREATE OR REPLACE FUNCTION public.m1_upsert_employee(_id uuid,_d jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m1_can_write() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.write','employees',_id,'denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 RETURN public.m1_apply_employee(auth.uid(),_id,_d,public.academic_exception_active());
END $$;

CREATE OR REPLACE FUNCTION public.m1_import_batch(_idempotency_key text,_rows jsonb,_commit boolean DEFAULT true) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m1_can_write() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employee.import','import_batches','denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 RETURN public.m1_import_core(auth.uid(),_idempotency_key,_rows,_commit,public.academic_exception_active());
END $$;

CREATE OR REPLACE FUNCTION public.m2_prepare_version(_employee uuid,_document uuid,_catalog uuid,_title text,_classification text,_purpose text,_name text,_mime text,_size bigint,_expires date) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE fmt jsonb; mx jsonb; doc uuid:=_document; ver integer; vid uuid; path text; ext text:=lower(substring(_name from '\.([A-Za-z0-9]+)$'));
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.upload','document_versions',_document); END IF;
 IF NOT public.decision_ok('m2.allowed_formats') THEN RETURN public.blocked('m2.allowed_formats'); END IF;
 IF NOT public.decision_ok('m2.max_file_size') THEN RETURN public.blocked('m2.max_file_size'); END IF;
 IF public.academic_exception_active() AND (lower(_name) NOT LIKE 'ficticio-%' OR NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee AND synthetic)) THEN
  RETURN jsonb_build_object('ok',false,'error','academic_file_required');
 END IF;
 fmt:=public.decision_value('m2.allowed_formats'); mx:=public.decision_value('m2.max_file_size');
 IF ext IS NULL OR ext IN ('exe','bat','cmd','com','msi','sh','js','vbs','ps1','jar','scr','dll','html','htm','svg') THEN RETURN jsonb_build_object('ok',false,'error','Extensión no permitida o ejecutable.'); END IF;
 IF NOT (fmt->'extensions') ? ext OR NOT (fmt->'mime_types') ? _mime THEN RETURN jsonb_build_object('ok',false,'error','Formato no autorizado por la política aprobada.'); END IF;
 IF _size<=0 OR _size>(mx->>'bytes')::bigint THEN RETURN jsonb_build_object('ok',false,'error','Tamaño fuera del límite aprobado.'); END IF;
 IF _expires IS NOT NULL AND _expires<CURRENT_DATE THEN RETURN jsonb_build_object('ok',false,'error','La fecha de vencimiento no puede estar en el pasado.'); END IF;
 IF doc IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) OR NOT EXISTS(SELECT 1 FROM public.catalogs WHERE id=_catalog AND kind='expediente_type') THEN RETURN jsonb_build_object('ok',false,'error','Empleado o tipo documental inválido.'); END IF;
  INSERT INTO public.document_records(employee_id,catalog_id,title,classification,purpose,created_by) VALUES(_employee,_catalog,left(_title,160),_classification,_purpose,auth.uid()) RETURNING id INTO doc;
 ELSIF NOT EXISTS(SELECT 1 FROM public.document_records WHERE id=doc AND state='vigente' AND employee_id=_employee) THEN RETURN jsonb_build_object('ok',false,'error','Documento inexistente o retirado.'); END IF;
 PERFORM pg_advisory_xact_lock(hashtext(doc::text));
 SELECT COALESCE(max(version),0)+1 INTO ver FROM public.document_versions WHERE document_id=doc;
 vid:=gen_random_uuid(); path:=_employee::text||'/'||doc::text||'/'||vid::text||'.'||ext;
 INSERT INTO public.document_versions(id,document_id,version,storage_path,expires_on,uploaded_by,original_name,mime_type,size_bytes) VALUES(vid,doc,ver,path,_expires,auth.uid(),left(_name,200),_mime,_size);
 PERFORM public.record_audit(auth.uid(),'document.prepare','document_versions',vid,'changed');
 RETURN jsonb_build_object('ok',true,'versionId',vid,'path',path,'version',ver);
END $$;

CREATE OR REPLACE FUNCTION public.job_run_expiry_core(_actor uuid,_trigger text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.scheduled_jobs; k text; d text; rid uuid; res jsonb; zone text;
BEGIN
 IF NOT public.decision_ok('security.activation_evidence') AND NOT public.academic_data_ready() THEN
  RETURN jsonb_build_object('ok',false,'error','No hay una excepción académica activa ni evidencia empresarial aprobada.','decision','security.academic_exception');
 END IF;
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
UPDATE public.scheduled_jobs SET enabled=false,required_decisions=ARRAY['m2.alert_calendar','m2.alert_timezone','m2.alert_recipients'] WHERE code='m2.expiry_review';

CREATE OR REPLACE FUNCTION public.email_delivery_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT NOT public.academic_exception_active() AND public.decision_ok('email.sender') AND COALESCE((public.decision_value('email.sender')->>'enabled')::boolean,false) AND COALESCE(public.decision_value('email.sender')->>'domain','')<>'' AND COALESCE(public.decision_value('email.sender')->>'provider','')<>'' AND public.decision_ok('m2.alert_channels') AND public.decision_value('m2.alert_channels')->'channels' ? 'correo'
$$;
UPDATE public.email_outbox SET status='retenido' WHERE status IN ('pendiente','fallido');

CREATE OR REPLACE FUNCTION public.security_revoke_academic(_actor uuid,_reason text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE new_value jsonb; evidence text;
BEGIN
 IF _actor IS NULL OR length(trim(coalesce(_reason,'')))<10 THEN RAISE EXCEPTION 'Reason required'; END IF;
 IF NOT public.academic_exception_active() THEN RETURN false; END IF;
 new_value:=(SELECT value||jsonb_build_object('revokedAt',now(),'revokedBy',_actor,'revocationReason',left(trim(_reason),500)) FROM public.business_decisions WHERE key='security.academic_exception');
 evidence:='Revocación académica por TI; docs/EXCEPCION-ACADEMICA.md';
 UPDATE public.business_decisions SET value=new_value,evidence_reference=evidence WHERE key='security.academic_exception';
 INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference) VALUES('security.academic_exception',new_value,_actor,evidence);
 UPDATE public.profiles SET access_enabled=false;
 UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='academic_exception_revoked' WHERE revoked_at IS NULL;
 UPDATE public.scheduled_jobs SET enabled=false,updated_by=_actor,updated_at=now();
 IF EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
  EXECUTE 'SELECT cron.alter_job(jobid, active := false) FROM cron.job WHERE jobname = ''alfarh-m2-expiry-review''';
 END IF;
 UPDATE public.email_outbox SET status='retenido' WHERE status IN ('pendiente','enviando','fallido');
 PERFORM public.record_audit(_actor,'academic.revoke','business_decisions',NULL,'changed');
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.academic_enterprise_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.key='security.activation_evidence' AND NEW.status='approved' AND public.academic_exception_active() THEN
  RAISE EXCEPTION 'Revoke academic exception before enterprise activation';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS academic_enterprise_guard ON public.business_decisions;
CREATE TRIGGER academic_enterprise_guard BEFORE INSERT OR UPDATE ON public.business_decisions FOR EACH ROW EXECUTE FUNCTION public.academic_enterprise_guard();

REVOKE ALL ON FUNCTION public.academic_exception_active(),public.academic_data_ready(),public.academic_employee_guard(),public.academic_related_employee_guard(),public.academic_role_guard(),public.academic_enterprise_guard(),public.security_revoke_academic(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.academic_exception_active(),public.academic_data_ready(),public.academic_employee_guard(),public.academic_related_employee_guard(),public.academic_role_guard(),public.academic_enterprise_guard(),public.security_revoke_academic(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.provision_identity(uuid,public.alfarh_role,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.provision_identity(uuid,public.alfarh_role,uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.job_run_expiry_core(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.job_run_expiry_core(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.access_ready(),public.security_status(),public.m1_upsert_employee(uuid,jsonb),public.m1_import_batch(text,jsonb,boolean),public.m2_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date),public.email_delivery_ready() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.access_ready(),public.security_status(),public.m1_upsert_employee(uuid,jsonb),public.m1_import_batch(text,jsonb,boolean),public.m2_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date),public.email_delivery_ready() TO authenticated,service_role;
