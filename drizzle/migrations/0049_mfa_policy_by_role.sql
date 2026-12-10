CREATE TABLE public.security_function_snapshots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 change_key text NOT NULL,
 function_signature text NOT NULL,
 definition text NOT NULL,
 captured_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(change_key,function_signature)
);
ALTER TABLE public.security_function_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_function_snapshots FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.security_function_snapshots IS 'Definiciones previas para reversión DEC-09.05; sin acceso de aplicación.';

-- Snapshot previous definitions before replacing anything
INSERT INTO public.security_function_snapshots(change_key,function_signature,definition)
SELECT 'dec-09.05-mfa-por-rol', p.oid::regprocedure::text, pg_get_functiondef(p.oid)
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('mfa_required','ti_manage_account','beta_home_save','beta_permission_matrix','beta_permission_set','beta_template_save','company_asset_finish','company_asset_prepare','company_catalog_save','company_relation_save','company_settings_save','company_settings_view','compensation_save','document_exception_save','document_rule_save','document_rules_admin','support_update');

-- Effective policy, closed by default
CREATE OR REPLACE FUNCTION public.mfa_policy_valid(_v jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT _v IS NOT NULL AND jsonb_typeof(_v)='object' AND _v->>'method'='totp' AND jsonb_typeof(_v->'roles')='array'
  AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_v->'roles') e WHERE jsonb_typeof(e)<>'string' OR e#>>'{}' NOT IN ('ti','rrhh','jefe','direccion','empleado'))
  AND (SELECT count(*) FROM jsonb_array_elements_text(_v->'roles'))=(SELECT count(DISTINCT x) FROM jsonb_array_elements_text(_v->'roles') x)
$$;
CREATE OR REPLACE FUNCTION public.mfa_policy_flexible() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.academic_exception_active() AND NOT public.decision_ok('security.activation_evidence')
$$;
CREATE OR REPLACE FUNCTION public.mfa_policy_roles() RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v jsonb; floor text[]:=ARRAY['ti','rrhh','jefe','direccion']; r text[];
BEGIN
 SELECT value INTO v FROM public.business_decisions WHERE key='security.mfa_roles' AND status='approved';
 IF NOT public.mfa_policy_valid(v) THEN RETURN floor; END IF;
 SELECT coalesce(array_agg(x ORDER BY x),'{}') INTO r FROM jsonb_array_elements_text(v->'roles') x;
 IF NOT public.mfa_policy_flexible() THEN r:=ARRAY(SELECT DISTINCT unnest(r||floor) ORDER BY 1); END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.mfa_required() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.role::text=ANY(public.mfa_policy_roles()))
$$;
CREATE OR REPLACE FUNCTION public.mfa_step_up_ok() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(auth.jwt()->>'aal','')='aal2'
$$;
CREATE OR REPLACE FUNCTION public.mfa_satisfied() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT NOT public.mfa_required() OR public.mfa_step_up_ok()
$$;

-- Value guard on the decision row (any writer, including privileged ones)
CREATE OR REPLACE FUNCTION public.mfa_policy_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.key='security.mfa_roles' THEN
  IF NOT public.mfa_policy_valid(NEW.value) THEN RAISE EXCEPTION 'Invalid MFA policy' USING ERRCODE='22023'; END IF;
  IF NOT public.mfa_policy_flexible() AND NOT (NEW.value->'roles') ?& ARRAY['ti','rrhh','jefe','direccion'] THEN RAISE EXCEPTION 'MFA policy below enterprise floor' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER mfa_policy_guard BEFORE INSERT OR UPDATE ON public.business_decisions FOR EACH ROW EXECUTE FUNCTION public.mfa_policy_guard();

-- TI view
CREATE OR REPLACE FUNCTION public.security_mfa_policy_view() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.business_decisions;
BEGIN
 IF NOT public.acts_as('ti') OR NOT public.mfa_satisfied() THEN RETURN public.denied(auth.uid(),'security.mfa.read','business_decisions',NULL); END IF;
 SELECT * INTO d FROM public.business_decisions WHERE key='security.mfa_roles';
 RETURN jsonb_build_object('ok',true,
  'configured',CASE WHEN d.status='approved' AND public.mfa_policy_valid(d.value) THEN d.value->'roles' ELSE NULL END,
  'effective',to_jsonb(public.mfa_policy_roles()),
  'valid',d.status='approved' AND public.mfa_policy_valid(d.value),
  'revision',md5(coalesce(d.value::text,'')||coalesce(d.approved_at::text,'')),
  'flexible',public.mfa_policy_flexible(),
  'enterprise',public.decision_ok('security.activation_evidence'),
  'stepUp',public.mfa_step_up_ok(),
  'factors',(SELECT coalesce(jsonb_object_agg(role,n),'{}') FROM (SELECT ur.role::text role,count(DISTINCT f.user_id) n FROM public.user_roles ur JOIN auth.mfa_factors f ON f.user_id=ur.user_id AND f.status='verified' GROUP BY 1) s),
  'accounts',(SELECT coalesce(jsonb_object_agg(role,n),'{}') FROM (SELECT role::text role,count(*) n FROM public.user_roles GROUP BY 1) s),
  'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('recordedAt',recorded_at,'roles',value->'roles','reason',evidence_reference) ORDER BY recorded_at DESC),'[]') FROM (SELECT * FROM public.decision_history WHERE decision_key='security.mfa_roles' ORDER BY recorded_at DESC LIMIT 20) h));
END $$;

-- TI save: explicit step-up, reason, optimistic concurrency, floor, audit
CREATE OR REPLACE FUNCTION public.security_mfa_policy_save(_revision text, _roles text[], _reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.business_decisions; nv jsonb; clean text[];
BEGIN
 IF NOT public.acts_as('ti') OR NOT public.mfa_step_up_ok() THEN RETURN public.denied(auth.uid(),'security.mfa.update','business_decisions',NULL); END IF;
 IF length(trim(coalesce(_reason,'')))<10 THEN RETURN jsonb_build_object('ok',false,'error','El motivo debe tener al menos 10 caracteres.'); END IF;
 SELECT coalesce(array_agg(DISTINCT x ORDER BY x),'{}') INTO clean FROM unnest(coalesce(_roles,'{}')) x;
 IF EXISTS(SELECT 1 FROM unnest(clean) x WHERE x NOT IN ('ti','rrhh','jefe','direccion','empleado')) THEN RETURN jsonb_build_object('ok',false,'error','Rol no válido.'); END IF;
 SELECT * INTO d FROM public.business_decisions WHERE key='security.mfa_roles' FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','La política no existe; se mantiene el cierre por defecto.'); END IF;
 IF md5(coalesce(d.value::text,'')||coalesce(d.approved_at::text,''))<>coalesce(_revision,'') THEN RETURN jsonb_build_object('ok',false,'error','La política cambió mientras editabas. Recarga y revisa antes de guardar.'); END IF;
 IF NOT public.mfa_policy_flexible() AND NOT clean @> ARRAY['ti','rrhh','jefe','direccion'] THEN RETURN jsonb_build_object('ok',false,'error','Fuera de la excepción académica, TI, RRHH, Jefatura y Dirección deben conservar MFA obligatorio.'); END IF;
 nv:=jsonb_build_object('method','totp','roles',to_jsonb(clean));
 IF public.mfa_policy_valid(d.value) AND (SELECT array_agg(x ORDER BY x) FROM jsonb_array_elements_text(d.value->'roles') x) IS NOT DISTINCT FROM clean THEN RETURN jsonb_build_object('ok',false,'error','No hay cambios que guardar.'); END IF;
 UPDATE public.business_decisions SET value=nv,status='approved',approved_by=auth.uid(),approved_at=now(),evidence_reference=left(trim(_reason),500) WHERE key='security.mfa_roles';
 INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference) VALUES('security.mfa_roles',nv,auth.uid(),left(trim(_reason),500));
 PERFORM public.record_audit(auth.uid(),'security.mfa.update','business_decisions',NULL,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

-- Align existing direct AAL2 checks: ordinary operations follow role policy, high impact keeps step-up
DO $$
DECLARE f record; def text; n int; old_check text:='coalesce(auth.jwt()->>''aal'','''')<>''aal2''';
BEGIN
 FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace WHERE ns.nspname='public' AND p.proname IN ('beta_home_save','beta_permission_matrix','beta_template_save','company_asset_finish','company_asset_prepare','company_catalog_save','company_relation_save','company_settings_view','document_exception_save','document_rules_admin','support_update','beta_permission_set','company_settings_save','compensation_save','document_rule_save') LOOP
  def:=pg_get_functiondef(f.oid);
  n:=(length(def)-length(replace(def,old_check,'')))/length(old_check);
  IF n<>1 THEN RAISE EXCEPTION 'Unexpected AAL check count % in %',n,f.proname; END IF;
  IF f.proname IN ('beta_permission_set','company_settings_save','compensation_save','document_rule_save') THEN
   EXECUTE replace(def,old_check,'NOT public.mfa_step_up_ok()');
  ELSE
   EXECUTE replace(def,old_check,'NOT public.mfa_satisfied()');
  END IF;
 END LOOP;
 SELECT pg_get_functiondef(p.oid) INTO def FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace WHERE ns.nspname='public' AND p.proname='ti_manage_account';
 old_check:='IF NOT public.acts_as(''ti'') THEN RETURN public.denied(auth.uid(),''identity.''||_action';
 n:=(length(def)-length(replace(def,old_check,'')))/length(old_check);
 IF n<>1 THEN RAISE EXCEPTION 'Unexpected TI gate count % in ti_manage_account',n; END IF;
 EXECUTE replace(def,old_check,'IF NOT public.acts_as(''ti'') OR NOT public.mfa_step_up_ok() THEN RETURN public.denied(auth.uid(),''identity.''||_action');
END $$;

REVOKE ALL ON FUNCTION public.mfa_policy_valid(jsonb), public.mfa_policy_flexible(), public.mfa_policy_roles(), public.mfa_required(), public.mfa_step_up_ok(), public.mfa_satisfied(), public.mfa_policy_guard(), public.security_mfa_policy_view(), public.security_mfa_policy_save(text,text[],text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mfa_required(), public.mfa_satisfied(), public.mfa_step_up_ok(), public.security_mfa_policy_view(), public.security_mfa_policy_save(text,text[],text) TO authenticated;