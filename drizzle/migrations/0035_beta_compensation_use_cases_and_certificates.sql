CREATE OR REPLACE FUNCTION public.compensation_read(_employee uuid,_cutoff date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'compensation.read','compensation',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'compensation.read','compensation',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'current',(SELECT jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=_cutoff AND (ends_on IS NULL OR ends_on>=_cutoff) ORDER BY starts_on DESC LIMIT 1),'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) ORDER BY starts_on DESC),'[]') FROM public.employee_compensation WHERE employee_id=_employee)); END $$;
CREATE OR REPLACE FUNCTION public.compensation_save(_employee uuid,_amount text,_from date,_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE lastrow public.employee_compensation; emp public.employees; contract text; rid uuid; BEGIN
 IF NOT public.acts_as('rrhh') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'compensation.update','compensation',_employee); END IF;
 IF _amount !~ '^[0-9]{1,14}(\.[0-9]{1,2})?$' OR _amount::numeric<=0 THEN RETURN jsonb_build_object('ok',false,'error','Valor COP inválido.'); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('compensation:'||_employee::text,0));SELECT * INTO emp FROM public.employees WHERE id=_employee;
 IF emp.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ficha no encontrada.'); END IF;
 SELECT code INTO contract FROM public.catalogs WHERE id=emp.contract_type_id;
 SELECT * INTO lastrow FROM public.employee_compensation WHERE employee_id=_employee ORDER BY starts_on DESC LIMIT 1 FOR UPDATE;
 IF lastrow.id IS NOT NULL AND _from<=lastrow.starts_on THEN RETURN jsonb_build_object('ok',false,'error','Registra una vigencia posterior a la última. El historial no se sobrescribe.'); END IF;
 IF lastrow.id IS NOT NULL AND (lastrow.ends_on IS NULL OR lastrow.ends_on>=_from) THEN UPDATE public.employee_compensation SET ends_on=_from-1 WHERE id=lastrow.id; END IF;
 INSERT INTO public.employee_compensation(employee_id,amount,kind,starts_on,ends_on,synthetic,created_by) VALUES(_employee,_amount::numeric,CASE contract WHEN 'PRESTACION_SERVICIOS' THEN 'honorarios' WHEN 'APRENDIZAJE' THEN 'apoyo_aprendizaje' ELSE 'salario' END,_from,_to,emp.synthetic,auth.uid()) RETURNING id INTO rid;
 PERFORM public.record_audit(auth.uid(),'compensation.update','compensation',_employee,'allowed');RETURN jsonb_build_object('ok',true,'id',rid);
EXCEPTION WHEN check_violation OR raise_exception THEN RETURN jsonb_build_object('ok',false,'error','Vigencia incompatible con el vínculo laboral o con otro periodo.'); END $$;
CREATE OR REPLACE FUNCTION public.m2_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; contract text; company text; tpl jsonb;BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'certificate.generate','employees',_employee); END IF;
 IF NOT public.decision_ok('m2.certificate_template') THEN RETURN public.blocked('m2.certificate_template'); END IF;
 SELECT legal_name INTO company FROM public.company_settings WHERE id;
 SELECT c.code,jsonb_build_object('empresa',company,'nombre',e.display_name,'tipo_documento',e.document_type,'documento',e.document_number,'cargo',p.name,'fecha_ingreso',e.hire_date,'fecha_retiro',e.termination_date,'contrato',c.label,'estado',e.status,'sintetico',e.synthetic) INTO contract,r FROM public.employees e LEFT JOIN public.positions p ON p.id=e.position_id LEFT JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_employee;
 IF r IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ficha no encontrada.'); END IF;
 tpl:=public.decision_value('m2.certificate_template');tpl:=jsonb_set(tpl,'{title}',to_jsonb(CASE WHEN contract='PRESTACION_SERVICIOS' THEN 'Certificación contractual' WHEN contract='APRENDIZAJE' THEN 'Certificación de vínculo de aprendizaje' ELSE 'Certificado laboral' END));tpl:=jsonb_set(tpl,'{body}',to_jsonb(replace(tpl->>'body','Alfa S.A.S.','{empresa}')));
 PERFORM public.record_audit(auth.uid(),'certificate.generate','employees',_employee,'allowed');RETURN jsonb_build_object('ok',true,'data',r,'template',tpl,'contractual',contract='PRESTACION_SERVICIOS'); END $$;
CREATE OR REPLACE FUNCTION public.m2_salary_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; s public.employee_compensation; label text;BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'certificate.compensation','compensation',_employee); END IF;
 SELECT * INTO s FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE) ORDER BY starts_on DESC LIMIT 1;
 IF s.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','No hay remuneración vigente válida para esta fecha.'); END IF;
 r:=public.m2_certificate_data(_employee);IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r; END IF;
 label:=CASE s.kind WHEN 'honorarios' THEN 'Honorarios mensuales de referencia' WHEN 'apoyo_aprendizaje' THEN 'Apoyo mensual de aprendizaje' ELSE 'Salario mensual' END;
 r:=jsonb_set(r,'{data}',r->'data'||jsonb_build_object('salario',s.amount::text,'moneda','COP','tipo_remuneracion',label));r:=jsonb_set(r,'{template,body}',to_jsonb((r->'template'->>'body')||E'\n{tipo_remuneracion}: {salario} {moneda}.'));
 PERFORM public.record_audit(auth.uid(),'certificate.compensation','compensation',_employee,'allowed');RETURN r;END $$;
COMMENT ON TABLE public.salary_certificate_authorizations IS 'DEPRECATED: retained historical authorizations; Beta certificates use RRHH authorization and valid employee_compensation.';
REVOKE EXECUTE ON FUNCTION public.m2_salary_authorization(uuid,numeric,text,date,text) FROM authenticated,anon,PUBLIC;
GRANT EXECUTE ON FUNCTION public.m2_salary_authorization(uuid,numeric,text,date,text) TO service_role;
DO $$ DECLARE f text;BEGIN FOREACH f IN ARRAY ARRAY['compensation_read(uuid,date)','compensation_save(uuid,text,date,date)','m2_certificate_data(uuid)','m2_salary_certificate_data(uuid)'] LOOP EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon';EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO authenticated,service_role';END LOOP;END $$;