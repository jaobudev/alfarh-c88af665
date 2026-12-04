CREATE OR REPLACE FUNCTION public.m2_applicability(_employee uuid,_code text,_applicable boolean,_evidence text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.applicability','employees',_employee);END IF;
 IF _code NOT IN ('EPS','ARL','PENSION') OR length(trim(COALESCE(_evidence,'')))<10 THEN RETURN jsonb_build_object('ok',false,'error','Tipo o evidencia de aplicabilidad inválidos.');END IF;
 INSERT INTO public.document_applicability(employee_id,catalog_code,applicable,evidence_reference) VALUES(_employee,_code,_applicable,_evidence) ON CONFLICT(employee_id,catalog_code) DO UPDATE SET applicable=EXCLUDED.applicable,evidence_reference=EXCLUDED.evidence_reference,seed_batch_id=NULL;
 PERFORM public.record_audit(auth.uid(),'document.applicability','employees',_employee,'changed'); RETURN jsonb_build_object('ok',true);END $$;
REVOKE ALL ON FUNCTION public.m2_applicability(uuid,text,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m2_applicability(uuid,text,boolean,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.m2_salary_authorization(_employee uuid,_amount numeric,_currency text,_until date,_evidence text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'salary.certificate_authorize','employees',_employee);END IF;
 IF _amount<=0 OR _currency !~ '^[A-Z]{3}$' OR _until<CURRENT_DATE OR length(trim(COALESCE(_evidence,'')))<10 THEN RETURN jsonb_build_object('ok',false,'error','Se requieren salario válido, moneda, vigencia y evidencia individual.');END IF;
 INSERT INTO public.salary_certificate_authorizations(employee_id,amount,currency,valid_until,evidence_reference,authorized_by) VALUES(_employee,_amount,_currency,_until,_evidence,auth.uid());
 PERFORM public.record_audit(auth.uid(),'salary.certificate_authorize','employees',_employee,'changed');RETURN jsonb_build_object('ok',true);END $$;
REVOKE ALL ON FUNCTION public.m2_salary_authorization(uuid,numeric,text,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m2_salary_authorization(uuid,numeric,text,date,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.m6_set_schedule(_employee uuid,_from date,_to date,_daily numeric,_workdays jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'schedule.write','employees',_employee);END IF;
 PERFORM pg_advisory_xact_lock(hashtext('schedule:'||_employee::text));
 IF _daily<=0 OR _daily>24 OR _to<_from OR jsonb_array_length(_workdays)=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(_workdays)x WHERE x NOT IN ('1','2','3','4','5','6','7')) THEN RETURN jsonb_build_object('ok',false,'error','Jornada inválida.');END IF;
 IF EXISTS(SELECT 1 FROM public.employee_work_schedules WHERE employee_id=_employee AND daterange(starts_on,ends_on,'[]')&&daterange(_from,_to,'[]')) THEN RETURN jsonb_build_object('ok',false,'error','La jornada se solapa con otra vigente.');END IF;
 INSERT INTO public.employee_work_schedules(employee_id,starts_on,ends_on,daily_hours,workdays) VALUES(_employee,_from,_to,_daily,_workdays);
 PERFORM public.record_audit(auth.uid(),'schedule.write','employees',_employee,'changed');RETURN jsonb_build_object('ok',true);END $$;
REVOKE ALL ON FUNCTION public.m6_set_schedule(uuid,date,date,numeric,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m6_set_schedule(uuid,date,date,numeric,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.m5_academic_overview() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('empleado') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'academic.evaluation.read','academic_evaluations',NULL);END IF;
 RETURN jsonb_build_object('ok',true,'aggregates',(SELECT COALESCE(jsonb_agg(x),'[]') FROM(SELECT c.id,c.name,count(*) evaluated,round(avg(a.result),2) average FROM public.academic_evaluations a JOIN public.evaluation_cycles c ON c.id=a.cycle_id WHERE (public.acts_as('rrhh') OR public.acts_as('direccion')) AND c.published_at IS NOT NULL GROUP BY c.id,c.name)x),
 'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'cycle',c.name,'employee',e.display_name,'code',e.code,'result',a.result,'synthetic',true)),'[]') FROM public.academic_evaluations a JOIN public.evaluation_cycles c ON c.id=a.cycle_id JOIN public.employees e ON e.id=a.employee_id WHERE public.acts_as('rrhh') OR (public.acts_as('empleado') AND a.employee_id=public.my_employee() AND c.published_at IS NOT NULL) OR (public.acts_as('jefe') AND public.manages(a.employee_id))));END $$;
REVOKE ALL ON FUNCTION public.m5_academic_overview() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m5_academic_overview() TO authenticated,service_role;