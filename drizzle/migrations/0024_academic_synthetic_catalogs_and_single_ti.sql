CREATE OR REPLACE FUNCTION public.academic_role_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE emp uuid;
BEGIN
 IF NOT public.academic_exception_active() THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND id IS DISTINCT FROM NEW.id) THEN RAISE EXCEPTION 'one_role_per_account'; END IF;
 IF NEW.role='ti' AND EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti' AND user_id<>NEW.user_id) THEN RAISE EXCEPTION 'single_ti_bootstrap'; END IF;
 SELECT employee_id INTO emp FROM public.profiles WHERE id=NEW.user_id;
 IF emp IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('identity:'||NEW.role::text||':'||emp::text,0));
  IF EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.employee_id=emp AND ur.role=NEW.role AND ur.user_id<>NEW.user_id) THEN RAISE EXCEPTION 'duplicate_role_employee'; END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.academic_provenance_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.academic_exception_active() THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN NEW.synthetic:=true;
 ELSIF NEW.synthetic IS DISTINCT FROM OLD.synthetic THEN RAISE EXCEPTION 'academic_provenance_immutable'; END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['sites','areas','positions','catalogs','holidays'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS academic_provenance_guard ON public.%I',t);
  EXECUTE format('CREATE TRIGGER academic_provenance_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.academic_provenance_guard()',t);
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.m1_catalogs() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.access_ready() THEN RETURN jsonb_build_object('denied',true); END IF;
 RETURN jsonb_build_object('denied',false,
  'sites',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',name) ORDER BY name) FROM public.sites),
  'areas',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',name) ORDER BY name) FROM public.areas),
  'positions',(SELECT jsonb_agg(jsonb_build_object('code',p.code,'label',p.name,'area',a.code) ORDER BY p.name) FROM public.positions p JOIN public.areas a ON a.id=p.area_id),
  'contracts',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic),
  'documentTypes',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',label) ORDER BY code) FROM public.catalogs WHERE kind='document_type' AND (NOT synthetic OR (public.academic_exception_active() AND code='PRUEBA'))));
END $$;

CREATE OR REPLACE FUNCTION public.complete_initial_password_change(_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Identity mismatch'; END IF;
 UPDATE public.profiles SET must_change_password=false WHERE id=_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Identity not found'; END IF;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'auth.password_change','profiles',_user_id,'changed');
END $$;

REVOKE ALL ON FUNCTION public.academic_role_guard(),public.academic_provenance_guard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.academic_role_guard(),public.academic_provenance_guard() TO service_role;
REVOKE ALL ON FUNCTION public.complete_initial_password_change(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_initial_password_change(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.m1_catalogs() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m1_catalogs() TO authenticated,service_role;
