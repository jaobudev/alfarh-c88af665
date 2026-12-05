CREATE OR REPLACE FUNCTION public.workspace_counts() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hr boolean:=public.acts_as('rrhh'); manager boolean:=public.acts_as('jefe'); own boolean:=public.acts_as('empleado'); direction boolean:=public.acts_as('direccion');
BEGIN
 IF NOT(hr OR manager OR own OR direction) THEN RETURN public.denied(auth.uid(),'workspace.counts','employees',NULL); END IF;
 IF direction THEN RETURN jsonb_build_object('ok',true,'employees',(SELECT count(*) FROM public.employees),'cycles',(SELECT count(DISTINCT c.id) FROM public.evaluation_cycles c JOIN public.academic_evaluations a ON a.cycle_id=c.id WHERE c.published_at IS NOT NULL)); END IF;
 RETURN jsonb_build_object('ok',true,'employees',(SELECT count(*) FROM public.employees e WHERE hr OR (manager AND public.manages(e.id)) OR (own AND e.id=public.my_employee())),'documents',(SELECT count(*) FROM public.document_records d WHERE public.m2_can_read_doc(d.id)),'vacations',(SELECT count(*) FROM public.vacation_requests v WHERE hr OR (manager AND public.manages(v.employee_id)) OR (own AND v.employee_id=public.my_employee())),'pendingVacations',(SELECT count(*) FROM public.vacation_requests v WHERE v.state IN ('radicada','en_aprobacion') AND (hr OR (manager AND public.manages(v.employee_id)))),'novelties',(SELECT count(*) FROM public.novelties n WHERE hr OR (manager AND public.manages(n.employee_id)) OR (own AND n.employee_id=public.my_employee())),'evaluations',(SELECT count(*) FROM public.academic_evaluations a JOIN public.evaluation_cycles c ON c.id=a.cycle_id WHERE hr OR (manager AND a.evaluator_employee_id=public.my_employee() AND public.manages(a.employee_id)) OR (own AND a.employee_id=public.my_employee() AND c.published_at IS NOT NULL)));
END $$;
REVOKE ALL ON FUNCTION public.workspace_counts() FROM PUBLIC,anon,service_role;GRANT EXECUTE ON FUNCTION public.workspace_counts() TO authenticated;

CREATE OR REPLACE FUNCTION public.m4_list_page(_employee uuid,_search text,_state text,_page integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; items jsonb;
BEGIN
 result:=public.m4_list(_employee);IF (result->>'ok')::boolean IS DISTINCT FROM true THEN RETURN result; END IF;
 WITH filtered AS (SELECT value FROM jsonb_array_elements(result->'items') WHERE (coalesce(_search,'')='' OR concat(value->>'employee',' ',value->>'code',' ',value->>'type') ILIKE '%'||left(_search,160)||'%') AND (coalesce(_state,'')='' OR value->>'state'=_state)), page_rows AS (SELECT value FROM filtered LIMIT 25 OFFSET (greatest(1,_page)-1)*25)
 SELECT jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(value) FROM page_rows),'[]'::jsonb),'total',(SELECT count(*) FROM filtered)) INTO items;
 RETURN items;
END $$;
REVOKE ALL ON FUNCTION public.m4_list_page(uuid,text,text,integer) FROM PUBLIC,anon,service_role;GRANT EXECUTE ON FUNCTION public.m4_list_page(uuid,text,text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.m5_evaluator_choices(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.evaluator_choices','profiles',NULL); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) THEN RETURN jsonb_build_object('ok',false,'error','Selecciona un empleado.'); END IF;
 RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT p.id,p.display_name name,r.role FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.access_enabled AND (r.role='rrhh' OR (r.role='jefe' AND (EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=_employee AND a.starts_on<=CURRENT_DATE AND (a.ends_on IS NULL OR a.ends_on>=CURRENT_DATE)) OR (NOT EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=_employee) AND EXISTS(SELECT 1 FROM public.employees WHERE id=_employee AND manager_employee_id=p.employee_id))))) ORDER BY p.display_name)x),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.m5_evaluator_choices(uuid) FROM PUBLIC,anon,service_role;GRANT EXECUTE ON FUNCTION public.m5_evaluator_choices(uuid) TO authenticated;