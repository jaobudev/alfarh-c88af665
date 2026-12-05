CREATE OR REPLACE FUNCTION public.ti_users(_d jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE q text:=left(coalesce(_d->>'search',''),160); pg integer:=greatest(1,coalesce((_d->>'page')::integer,1)); sz integer:=least(50,greatest(1,coalesce((_d->>'pageSize')::integer,10))); result jsonb;
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'users.read','profiles',NULL); END IF;
 WITH rows AS (SELECT p.id,p.display_name name,u.email,p.access_enabled enabled,p.must_change_password "mustChange",p.employee_id "employeeId",e.code "employeeCode",e.display_name "employeeName",r.role::text role,EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=p.id AND f.factor_type='totp' AND f.status='verified') "mfaVerified" FROM public.profiles p JOIN auth.users u ON u.id=p.id LEFT JOIN public.employees e ON e.id=p.employee_id LEFT JOIN public.user_roles r ON r.user_id=p.id), filtered AS (SELECT * FROM rows WHERE (q='' OR name ILIKE '%'||q||'%' OR email ILIKE '%'||q||'%' OR "employeeCode" ILIKE '%'||q||'%') AND (coalesce(_d->>'role','')='' OR role=_d->>'role') AND (coalesce(_d->>'state','')='' OR enabled=(_d->>'state'='enabled'))), page_rows AS (SELECT * FROM filtered ORDER BY name,id LIMIT sz OFFSET (pg-1)*sz)
 SELECT jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM page_rows x),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'stats',jsonb_build_object('total',(SELECT count(*) FROM rows),'enabled',(SELECT count(*) FROM rows WHERE enabled),'mfa',(SELECT count(*) FROM rows WHERE "mfaVerified"),'pending',(SELECT count(*) FROM rows WHERE "mustChange"))) INTO result;
 PERFORM public.record_audit(auth.uid(),'users.read','profiles',NULL,'allowed'); RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ti_users(jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.ti_users(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.ti_employee_choices(_search text DEFAULT '',_page integer DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'identity.employee_choices','profiles',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT id,code,display_name name FROM public.employees WHERE status='activo' AND (NOT public.academic_exception_active() OR synthetic) AND (coalesce(_search,'')='' OR code ILIKE '%'||left(_search,160)||'%' OR display_name ILIKE '%'||left(_search,160)||'%') ORDER BY code LIMIT 20 OFFSET (greatest(1,_page)-1)*20)x),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.ti_employee_choices(text,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.ti_employee_choices(text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.ti_manage_account(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; emp uuid; r public.alfarh_role; old_r public.alfarh_role; em text; p public.profiles%ROWTYPE; day date; item uuid;
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'identity.'||_action,'profiles',NULL); END IF;
 target:=nullif(_d->>'userId','')::uuid;
 IF target IS NULL OR target=auth.uid() THEN RETURN jsonb_build_object('ok',false,'error','No puedes modificar tu propia cuenta.'); END IF;
 SELECT * INTO p FROM public.profiles WHERE id=target FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Cuenta no encontrada.'); END IF;
 SELECT role INTO old_r FROM public.user_roles WHERE user_id=target FOR UPDATE;
 IF old_r='ti' THEN RETURN jsonb_build_object('ok',false,'error','La cuenta TI inicial está protegida.'); END IF;
 IF _action='edit' THEN
  r:=(_d->>'role')::public.alfarh_role; emp:=nullif(_d->>'employeeId','')::uuid;
  IF r='ti' OR r IS NULL THEN RETURN jsonb_build_object('ok',false,'error','No se puede crear otro administrador TI.'); END IF;
  IF length(trim(coalesce(_d->>'name',''))) NOT BETWEEN 1 AND 160 THEN RETURN jsonb_build_object('ok',false,'error','Escribe un nombre válido.'); END IF;
  SELECT email INTO em FROM auth.users WHERE id=target;
  IF public.academic_exception_active() AND NOT public.academic_identity_allowed(em,r) THEN RETURN jsonb_build_object('ok',false,'error','Identidad académica no permitida.'); END IF;
  IF (r IN ('empleado','jefe') AND emp IS NULL) OR (r IN ('rrhh','direccion') AND emp IS NOT NULL) THEN RETURN jsonb_build_object('ok',false,'error','El vínculo no corresponde al rol.'); END IF;
  IF emp IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=emp AND status='activo' AND (NOT public.academic_exception_active() OR synthetic)) THEN RETURN jsonb_build_object('ok',false,'error','Selecciona una ficha activa.'); END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||r::text||':'||emp::text,0));
   IF EXISTS(SELECT 1 FROM public.profiles x JOIN public.user_roles ur ON ur.user_id=x.id WHERE x.employee_id=emp AND ur.role=r AND x.id<>target) THEN RETURN jsonb_build_object('ok',false,'error','Ya existe una cuenta con ese rol y ficha.'); END IF;
  END IF;
  IF old_r='jefe' AND (r<>'jefe' OR emp IS DISTINCT FROM p.employee_id) THEN UPDATE public.assignments SET ends_on=CURRENT_DATE-1 WHERE manager_user_id=target AND (ends_on IS NULL OR ends_on>=CURRENT_DATE); END IF;
  UPDATE public.profiles SET display_name=trim(_d->>'name'),employee_id=emp WHERE id=target;
  IF old_r IS NULL THEN INSERT INTO public.user_roles(user_id,role) VALUES(target,r); ELSE UPDATE public.user_roles SET role=r WHERE user_id=target; END IF;
  UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='identity_changed' WHERE user_id=target AND revoked_at IS NULL;
 ELSIF _action='enabled' THEN
  UPDATE public.profiles SET access_enabled=(_d->>'enabled')::boolean WHERE id=target;
  IF NOT (_d->>'enabled')::boolean THEN UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='access_disabled' WHERE user_id=target AND revoked_at IS NULL; END IF;
 ELSIF _action='sessions' THEN UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='ti_revoked' WHERE user_id=target AND revoked_at IS NULL;
 ELSIF _action='reset_check' THEN RETURN jsonb_build_object('ok',true);
 ELSIF _action='reset_complete' THEN
  UPDATE public.profiles SET must_change_password=true WHERE id=target;
  UPDATE public.app_sessions SET revoked_at=now(),revoke_reason='administrative_password_reset' WHERE user_id=target AND revoked_at IS NULL;
 ELSIF _action IN ('assign','assignment_end','assignment_sync') THEN
  IF old_r<>'jefe' OR p.employee_id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Selecciona una cuenta de Jefatura vinculada.'); END IF;
  IF _action='assignment_sync' THEN
   INSERT INTO public.assignments(manager_user_id,employee_id,starts_on) SELECT target,e.id,CURRENT_DATE FROM public.employees e WHERE e.manager_employee_id=p.employee_id AND e.status='activo' AND NOT EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=target AND a.employee_id=e.id AND (a.ends_on IS NULL OR a.ends_on>=CURRENT_DATE)) ON CONFLICT DO NOTHING;
  ELSE
   emp:=nullif(_d->>'employeeId','')::uuid; day:=coalesce(nullif(_d->>'date','')::date,CURRENT_DATE);
   IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=emp AND status='activo' AND id<>p.employee_id AND (NOT public.academic_exception_active() OR (synthetic AND manager_employee_id=p.employee_id))) THEN RETURN jsonb_build_object('ok',false,'error','La ficha no pertenece a esta jefatura autorizada.'); END IF;
   IF _action='assign' THEN
    IF EXISTS(SELECT 1 FROM public.assignments WHERE manager_user_id=target AND employee_id=emp AND (ends_on IS NULL OR ends_on>=day)) THEN RETURN jsonb_build_object('ok',false,'error','La asignación ya está vigente.'); END IF;
    INSERT INTO public.assignments(manager_user_id,employee_id,starts_on) VALUES(target,emp,day);
   ELSE
    UPDATE public.assignments SET ends_on=day WHERE manager_user_id=target AND employee_id=emp AND starts_on<=day AND (ends_on IS NULL OR ends_on>day);
    IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No existe una asignación vigente para esa fecha.'); END IF;
   END IF;
  END IF;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción no permitida.'); END IF;
 PERFORM public.record_audit(auth.uid(),'identity.'||_action,'profiles',target,'changed'); RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN invalid_text_representation OR check_violation OR unique_violation OR raise_exception THEN RETURN jsonb_build_object('ok',false,'error','El cambio no cumple las reglas de identidad o asignación. No se aplicó.');
END $$;
REVOKE ALL ON FUNCTION public.ti_manage_account(text,jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.ti_manage_account(text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.ti_assignments(_user uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'assignments.read','profiles',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT e.id "employeeId",e.code,e.display_name name,a.starts_on "startsOn",a.ends_on "endsOn",CASE WHEN a.manager_user_id IS NULL THEN 'jerarquia' ELSE 'explicita' END source FROM public.profiles p JOIN public.employees e ON e.manager_employee_id=p.employee_id LEFT JOIN public.assignments a ON a.manager_user_id=p.id AND a.employee_id=e.id WHERE p.id=_user AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=p.id AND role='jefe') ORDER BY e.code)x),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.ti_assignments(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.ti_assignments(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.manages(_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.acts_as('jefe') AND (EXISTS(SELECT 1 FROM public.assignments WHERE manager_user_id=auth.uid() AND employee_id=_employee AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE)) OR (NOT EXISTS(SELECT 1 FROM public.assignments WHERE manager_user_id=auth.uid() AND employee_id=_employee) AND EXISTS(SELECT 1 FROM public.employees e JOIN public.profiles pr ON pr.employee_id=e.manager_employee_id WHERE e.id=_employee AND pr.id=auth.uid()))) $$;
REVOKE ALL ON FUNCTION public.manages(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.manages(uuid) TO authenticated,service_role;

-- Disable unsafe legacy remove/grant operations; preserve technical audit functionality.
CREATE OR REPLACE FUNCTION public.tr_admin(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid;
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'admin.'||_action,'user_roles',NULL); END IF;
 IF _action='users' THEN RETURN public.ti_users(_d);
 ELSIF _action IN ('grant','revoke') THEN RETURN jsonb_build_object('ok',false,'error','Utiliza Editar usuario para reemplazar el rol de forma atómica.');
 ELSIF _action='assign' THEN RETURN jsonb_build_object('ok',false,'error','Utiliza la gestión validada de asignaciones.');
 ELSIF _action='audit' THEN RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(x ORDER BY (x->>'id')::bigint DESC) FROM (SELECT jsonb_build_object('id',id,'actor',actor_id,'action',action,'resource',resource,'outcome',outcome,'at',recorded_at) x FROM public.audit_events ORDER BY id DESC LIMIT least(coalesce((_d->>'limit')::int,100),500))q),'[]'));
 ELSIF _action='security_summary' THEN RETURN jsonb_build_object('ok',true,'denied24h',(SELECT count(*) FROM public.audit_events WHERE outcome='denied' AND recorded_at>now()-interval '24 hours'),'lockouts',(SELECT count(*) FROM public.auth_lockouts WHERE locked_until>now()),'sessions',(SELECT count(*) FROM public.app_sessions WHERE revoked_at IS NULL),'openCriticalDefects',(SELECT count(*) FROM public.defects WHERE state='abierto' AND severity IN ('critica','alta')));
 ELSIF _action='defects' THEN RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'title',title,'severity',severity,'state',state,'acceptance',acceptance_reference,'createdAt',created_at) ORDER BY created_at DESC) FROM public.defects),'[]'));
 ELSIF _action='defect' THEN IF _d ? 'id' THEN UPDATE public.defects SET state=_d->>'state',acceptance_reference=_d->>'acceptance',updated_at=now() WHERE id=(_d->>'id')::uuid; ELSE INSERT INTO public.defects(title,severity,created_by) VALUES(_d->>'title',_d->>'severity',auth.uid()); END IF;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 PERFORM public.record_audit(auth.uid(),'admin.'||_action,'user_roles',NULL,'changed'); RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.tr_admin(text,jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.tr_admin(text,jsonb) TO authenticated;