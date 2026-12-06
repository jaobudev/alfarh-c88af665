-- Candidate permission controls: extend the existing permissions/role_permissions tables.
-- Only existing role/scope capabilities are configurable; no expansion of privileges.
CREATE TABLE public.beta_permission_options(
 role public.alfarh_role NOT NULL,
 permission_id uuid NOT NULL REFERENCES public.permissions(id),
 label text NOT NULL,
 PRIMARY KEY(role,permission_id)
);
REVOKE ALL ON public.beta_permission_options FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.beta_permission_options TO service_role;
ALTER TABLE public.beta_permission_options ENABLE ROW LEVEL SECURITY;
WITH seed(role,resource,action,scope,label) AS (VALUES 
('rrhh','employees','manage','all','Crear, editar, retirar e importar empleados'),
('rrhh','compensation','read','all','Consultar remuneración e historial'),
('empleado','compensation','read','own','Consultar remuneración propia'),
('rrhh','compensation','write','all','Registrar vigencias de remuneración'),
('rrhh','certificates','generate','all','Generar documentos a partir de datos laborales'),
('empleado','certificates','generate','own','Generar certificación propia sin salario'),
('rrhh','certificates','salary','all','Generar certificado con salario'),
('rrhh','reports','read','aggregate','Consultar reportes agregados'),
('direccion','reports','read','aggregate','Consultar reportes agregados'),
('rrhh','reports','detail','all','Exportar detalle individual de empleados'))
INSERT INTO public.permissions(resource,action,data_scope,purpose)
 SELECT DISTINCT resource,action,scope,label FROM seed ON CONFLICT(resource,action,data_scope) DO NOTHING;
WITH seed(role,resource,action,scope,label) AS (VALUES 
('rrhh','employees','manage','all','Crear, editar, retirar e importar empleados'),
('rrhh','compensation','read','all','Consultar remuneración e historial'),
('empleado','compensation','read','own','Consultar remuneración propia'),
('rrhh','compensation','write','all','Registrar vigencias de remuneración'),
('rrhh','certificates','generate','all','Generar documentos a partir de datos laborales'),
('empleado','certificates','generate','own','Generar certificación propia sin salario'),
('rrhh','certificates','salary','all','Generar certificado con salario'),
('rrhh','reports','read','aggregate','Consultar reportes agregados'),
('direccion','reports','read','aggregate','Consultar reportes agregados'),
('rrhh','reports','detail','all','Exportar detalle individual de empleados'))
INSERT INTO public.beta_permission_options(role,permission_id,label)
 SELECT s.role::public.alfarh_role,p.id,s.label FROM seed s JOIN public.permissions p ON p.resource=s.resource AND p.action=s.action AND p.data_scope=s.scope;
INSERT INTO public.role_permissions(role,permission_id)
 SELECT role,permission_id FROM public.beta_permission_options ON CONFLICT DO NOTHING;
CREATE TABLE public.beta_permission_history(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),role public.alfarh_role NOT NULL,permission_id uuid NOT NULL REFERENCES public.permissions(id),
 enabled boolean NOT NULL,actor_id uuid NOT NULL REFERENCES public.profiles(id),reason text NOT NULL CHECK(length(reason) BETWEEN 10 AND 500),recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.beta_permission_history FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.beta_permission_history TO service_role;
ALTER TABLE public.beta_permission_history ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER beta_permission_history_immutable BEFORE UPDATE OR DELETE ON public.beta_permission_history FOR EACH ROW EXECUTE FUNCTION public.append_only();
CREATE FUNCTION public.beta_capability_allowed(_resource text,_action text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.access_ready() AND EXISTS(
 SELECT 1 FROM public.user_roles u JOIN public.role_permissions rp ON rp.role=u.role
 JOIN public.beta_permission_options o ON o.role=rp.role AND o.permission_id=rp.permission_id
 JOIN public.permissions p ON p.id=rp.permission_id
 WHERE u.user_id=auth.uid() AND p.resource=_resource AND p.action=_action)
$$;
REVOKE ALL ON FUNCTION public.beta_capability_allowed(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_capability_allowed(text,text) TO service_role;
CREATE FUNCTION public.beta_permission_matrix() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'permission.matrix','permissions',NULL);END IF;
 RETURN jsonb_build_object('ok',true,'items',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',o.role,'permissionId',p.id,'resource',p.resource,'action',p.action,'scope',p.data_scope,'label',o.label,'enabled',rp.permission_id IS NOT NULL) ORDER BY o.role,o.label),'[]'::jsonb)
 FROM public.beta_permission_options o JOIN public.permissions p ON p.id=o.permission_id LEFT JOIN public.role_permissions rp ON rp.permission_id=o.permission_id AND rp.role=o.role));
END $$;
CREATE FUNCTION public.beta_permission_set(_role public.alfarh_role,_permission uuid,_enabled boolean,_expected boolean,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current_value boolean;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'permission.update','permissions',_permission);END IF;
 IF _enabled IS NULL OR _expected IS NULL OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 10 AND 500 OR NOT EXISTS(SELECT 1 FROM public.beta_permission_options WHERE role=_role AND permission_id=_permission) THEN RETURN jsonb_build_object('ok',false,'error','Permiso no configurable o justificación inválida.');END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_role::text||':'||_permission::text,0));
 SELECT EXISTS(SELECT 1 FROM public.role_permissions WHERE role=_role AND permission_id=_permission) INTO current_value;
 IF current_value IS DISTINCT FROM _expected THEN RETURN jsonb_build_object('ok',false,'error','El permiso cambió; actualiza y revisa antes de guardar.');END IF;
 IF current_value=_enabled THEN RETURN jsonb_build_object('ok',true);END IF;
 IF _enabled THEN INSERT INTO public.role_permissions(role,permission_id) VALUES(_role,_permission) ON CONFLICT DO NOTHING;
 ELSE DELETE FROM public.role_permissions WHERE role=_role AND permission_id=_permission;END IF;
 INSERT INTO public.beta_permission_history(role,permission_id,enabled,actor_id,reason) VALUES(_role,_permission,_enabled,auth.uid(),btrim(_reason));
 PERFORM public.record_audit(auth.uid(),'permission.update','permissions',_permission,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.beta_permission_matrix(),public.beta_permission_set(public.alfarh_role,uuid,boolean,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_permission_matrix(),public.beta_permission_set(public.alfarh_role,uuid,boolean,boolean,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.m1_can_write()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT public.access_ready() AND public.has_role(auth.uid(),'rrhh') AND public.beta_capability_allowed('employees','manage') $function$;

CREATE OR REPLACE FUNCTION public.compensation_read(_employee uuid, _cutoff date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ BEGIN
 IF NOT public.beta_capability_allowed('compensation','read') THEN RETURN public.denied(auth.uid(),'permission.denied','compensation',NULL); END IF;

 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'compensation.read','compensation',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'compensation.read','compensation',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'current',(SELECT jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=_cutoff AND (ends_on IS NULL OR ends_on>=_cutoff) ORDER BY starts_on DESC LIMIT 1),'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) ORDER BY starts_on DESC),'[]') FROM public.employee_compensation WHERE employee_id=_employee)); END $function$;

CREATE OR REPLACE FUNCTION public.compensation_save(_employee uuid, _amount text, _from date, _to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE lastrow public.employee_compensation; emp public.employees; contract text; rid uuid; BEGIN
 IF NOT public.beta_capability_allowed('compensation','write') THEN RETURN public.denied(auth.uid(),'permission.denied','compensation',NULL); END IF;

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
EXCEPTION WHEN check_violation OR raise_exception THEN RETURN jsonb_build_object('ok',false,'error','Vigencia incompatible con el vínculo laboral o con otro periodo.'); END $function$;

CREATE OR REPLACE FUNCTION public.m2_certificate_data(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; contract text; company text; tpl jsonb;BEGIN
 IF NOT public.beta_capability_allowed('certificates','generate') THEN RETURN public.denied(auth.uid(),'permission.denied','certificates',NULL); END IF;

 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'certificate.generate','employees',_employee); END IF;
 IF NOT public.decision_ok('m2.certificate_template') THEN RETURN public.blocked('m2.certificate_template'); END IF;
 SELECT legal_name INTO company FROM public.company_settings WHERE id;
 SELECT c.code,jsonb_build_object('empresa',company,'nombre',e.display_name,'tipo_documento',e.document_type,'documento',e.document_number,'cargo',p.name,'fecha_ingreso',e.hire_date,'fecha_retiro',e.termination_date,'contrato',c.label,'estado',e.status,'sintetico',e.synthetic) INTO contract,r FROM public.employees e LEFT JOIN public.positions p ON p.id=e.position_id LEFT JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_employee;
 IF r IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ficha no encontrada.'); END IF;
 tpl:=public.decision_value('m2.certificate_template');tpl:=jsonb_set(tpl,'{title}',to_jsonb(CASE WHEN contract='PRESTACION_SERVICIOS' THEN 'Certificación contractual' WHEN contract='APRENDIZAJE' THEN 'Certificación de vínculo de aprendizaje' ELSE 'Certificado laboral' END));tpl:=jsonb_set(tpl,'{body}',to_jsonb(replace(tpl->>'body','Alfa S.A.S.','{empresa}')));
 PERFORM public.record_audit(auth.uid(),'certificate.generate','employees',_employee,'allowed');RETURN jsonb_build_object('ok',true,'data',r,'template',tpl,'contractual',contract='PRESTACION_SERVICIOS'); END $function$;

CREATE OR REPLACE FUNCTION public.m2_salary_certificate_data(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; s public.employee_compensation; label text;BEGIN
 IF NOT public.beta_capability_allowed('certificates','salary') OR NOT public.beta_capability_allowed('compensation','read') THEN RETURN public.denied(auth.uid(),'permission.denied','certificates',NULL); END IF;

 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'certificate.compensation','compensation',_employee); END IF;
 SELECT * INTO s FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE) ORDER BY starts_on DESC LIMIT 1;
 IF s.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','No hay remuneración vigente válida para esta fecha.'); END IF;
 -- Preserve historical authorizations, but do not reinstate the retired per-certificate gate.
 r:=public.m2_certificate_data(_employee);IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r; END IF;
 label:=CASE s.kind WHEN 'honorarios' THEN 'Honorarios mensuales de referencia' WHEN 'apoyo_aprendizaje' THEN 'Apoyo mensual de aprendizaje' ELSE 'Salario mensual' END;
 r:=jsonb_set(r,'{data}',r->'data'||jsonb_build_object('salario',s.amount::text,'moneda','COP','tipo_remuneracion',label));r:=jsonb_set(r,'{template,body}',to_jsonb((r->'template'->>'body')||E'\n{tipo_remuneracion}: {salario} {moneda}.'));
 PERFORM public.record_audit(auth.uid(),'certificate.compensation','compensation',_employee,'allowed');RETURN r;END $function$;

CREATE OR REPLACE FUNCTION public.m6_indicators(_from date, _to date, _cutoff date, _site uuid, _area uuid, _contract uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE hc_cut int;hc_from int;hc_to int;exits int;avg_hc numeric;abs_h numeric;sched numeric;license_h numeric;complete int;unknown_docs int;perf numeric;req jsonb;missing_hours boolean;
BEGIN
 IF NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;

 IF NOT(public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.indicators','employees',NULL); END IF;
 IF _from IS NULL OR _to IS NULL OR _cutoff IS NULL OR _to<_from OR _cutoff<_from THEN RETURN jsonb_build_object('ok',false,'error','Periodo o corte incoherente.'); END IF;
 SELECT count(*) INTO hc_cut FROM public.m6_population(_cutoff,_site,_area,_contract);
 SELECT count(*) INTO hc_from FROM public.m6_population(_from,_site,_area,_contract);
 SELECT count(*) INTO hc_to FROM public.m6_population(_to,_site,_area,_contract);
 SELECT count(*) INTO exits FROM public.employees e WHERE e.termination_date BETWEEN _from AND _to AND EXISTS(SELECT 1 FROM public.m6_population(e.termination_date,_site,_area,_contract)p WHERE p.id=e.id);
 avg_hc:=(hc_from+hc_to)/2.0;
 IF public.decision_ok('m6.scheduled_hours') AND public.decision_ok('m6.absence_eligibility') THEN
 WITH daily AS (SELECT p.id AS employee_id,g.d::date AS work_day,public.m6_daily_hours(p.id,g.d::date) AS hours FROM generate_series(_from,_to,interval '1 day')g(d) CROSS JOIN LATERAL public.m6_population(g.d::date,_site,_area,_contract)p), calc AS (
 SELECT d.*,LEAST(d.hours,COALESCE((SELECT sum(public.m6_novelty_day_hours(n.id,d.work_day)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'included_codes' ? t.code),0)) AS eligible,
 LEAST(d.hours,COALESCE((SELECT sum(public.m6_novelty_day_hours(n.id,d.work_day)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'separate_license_codes' ? t.code),0)) AS licenses,
 EXISTS(SELECT 1 FROM public.vacation_requests v WHERE v.employee_id=d.employee_id AND v.state IN ('aprobada','disfrutada') AND d.work_day BETWEEN v.starts_on AND v.ends_on) AS vacation FROM daily d)
 SELECT COALESCE(sum(hours),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN GREATEST(0,LEAST(eligible,hours-licenses)) ELSE 0 END),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN licenses ELSE 0 END),0),COALESCE(bool_or(hours IS NULL),false) INTO sched,abs_h,license_h,missing_hours FROM calc;
 IF missing_hours OR EXISTS(SELECT 1 FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.state='aprobada' AND n.starts_on<>n.ends_on AND n.starts_on<=_to AND n.ends_on>=_from AND (public.decision_value('m6.absence_eligibility')->'included_codes' ? t.code OR public.decision_value('m6.absence_eligibility')->'separate_license_codes' ? t.code) AND EXISTS(SELECT 1 FROM generate_series(GREATEST(n.starts_on,_from),LEAST(n.ends_on,_to),interval '1 day')g(d) WHERE EXISTS(SELECT 1 FROM public.m6_population(g.d::date,_site,_area,_contract) p WHERE p.id=n.employee_id) AND NOT EXISTS(SELECT 1 FROM public.novelty_daily_hours h WHERE h.novelty_id=n.id AND h.day=g.d::date)) AND EXISTS(SELECT 1 FROM public.m6_population(LEAST(n.ends_on,_to),_site,_area,_contract)p WHERE p.id=n.employee_id)) THEN sched:=NULL; END IF;
 END IF;
 req:=public.decision_value('m2.required_documents');
 IF req IS NOT NULL THEN
 SELECT count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM public.m2_document_requirements_at(p.id,_cutoff) r WHERE r.applicable IS NULL OR (r.applicable AND NOT EXISTS(SELECT 1 FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id JOIN LATERAL(SELECT * FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado' AND v.created_at::date<=_cutoff ORDER BY version DESC LIMIT 1)v ON true WHERE d.employee_id=p.id AND c.code=r.code AND d.state='vigente' AND (v.expires_on IS NULL OR v.expires_on>=_cutoff))))),count(*) FILTER(WHERE EXISTS(SELECT 1 FROM public.m2_document_requirements_at(p.id,_cutoff)r WHERE r.applicable IS NULL)) INTO complete,unknown_docs FROM public.m6_population(_cutoff,_site,_area,_contract)p;
 END IF;
 SELECT round(avg(ev.result),2) INTO perf FROM (SELECT cycle_id,employee_id,result FROM public.evaluations UNION ALL SELECT a.cycle_id,a.employee_id,a.result FROM public.academic_evaluations a WHERE NOT EXISTS(SELECT 1 FROM public.evaluations actual WHERE actual.cycle_id=a.cycle_id AND actual.employee_id=a.employee_id AND actual.result IS NOT NULL))ev JOIN public.evaluation_cycles c ON c.id=ev.cycle_id JOIN public.m6_population(_cutoff,_site,_area,_contract)p ON p.id=ev.employee_id WHERE c.published_at IS NOT NULL AND c.published_at::date<=_cutoff AND c.ends_on BETWEEN _from AND _to AND ev.result IS NOT NULL;
 PERFORM public.record_audit(auth.uid(),'report.indicators','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'filters',jsonb_build_object('from',_from,'to',_to,'cutoff',_cutoff,'site',_site,'area',_area,'contract',_contract),'headcount',hc_cut,
 'turnover',CASE WHEN avg_hc=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(exits/avg_hc*100,2),'numerator',exits,'denominator',avg_hc) END,
 'absenteeism',CASE WHEN sched IS NULL THEN jsonb_build_object('value',NULL,'reason','Calendario, jornada o distribución diaria de horas pendientes') WHEN sched=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(abs_h/sched*100,2),'numerator',abs_h,'denominator',sched) END,
 'scheduledHours',sched,'scheduledLicensesHours',license_h,
 'documentIntegrity',CASE WHEN req IS NULL OR unknown_docs>0 THEN jsonb_build_object('value',NULL,'reason','Aplicabilidad documental sin determinar','unknownEmployees',unknown_docs) WHEN hc_cut=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(complete::numeric/hc_cut*100,2),'numerator',complete,'denominator',hc_cut) END,
 'performance',CASE WHEN perf IS NULL THEN jsonb_build_object('value',NULL,'reason','Sin resultados publicados en el periodo') ELSE jsonb_build_object('value',perf) END,
 'bySite',(SELECT COALESCE(jsonb_agg(jsonb_build_object('site',s.name,'headcount',(SELECT count(*) FROM public.m6_population(_cutoff,s.id,_area,_contract))) ORDER BY s.name),'[]') FROM public.sites s WHERE _site IS NULL OR s.id=_site));
END $function$;

CREATE OR REPLACE FUNCTION public.m6_detail_rows(_cutoff date, _site uuid, _area uuid, _contract uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.beta_capability_allowed('reports','detail') OR NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;

 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'report.export_detail','employees',NULL); END IF;
 PERFORM public.record_audit(auth.uid(),'report.export_detail','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'rows',COALESCE((SELECT jsonb_agg(jsonb_build_object('codigo',p.code,'nombre',p.display_name,'sede',s.name,'area',a.name,'cargo',po.name,'contrato',c.label,'ingreso',p.hire_date,'estado',p.status,'sintetico',p.synthetic) ORDER BY p.code)
  FROM public.m6_population(_cutoff,_site,_area,_contract) p LEFT JOIN public.sites s ON s.id=p.site_id LEFT JOIN public.areas a ON a.id=p.area_id LEFT JOIN public.positions po ON po.id=p.position_id LEFT JOIN public.catalogs c ON c.id=p.contract_type_id),'[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.m6_filters()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;
 IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.filters','sites',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'sites',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.sites),'areas',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.areas),'contracts',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic)); END $function$;

CREATE OR REPLACE FUNCTION public.beta_m6_indicators(_from date, _to date, _cutoff date, _site uuid, _area uuid, _contract uuid, _project uuid, _city text, _position uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE hc_cut int;hc_from int;hc_to int;exits int;avg_hc numeric;abs_h numeric;sched numeric;license_h numeric;complete int;unknown_docs int;perf numeric;req jsonb;missing_hours boolean;
BEGIN
 IF NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;

 IF NOT(public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.indicators','employees',NULL); END IF;
 IF _from IS NULL OR _to IS NULL OR _cutoff IS NULL OR _to<_from OR _cutoff<_from THEN RETURN jsonb_build_object('ok',false,'error','Periodo o corte incoherente.'); END IF;
 SELECT count(*) INTO hc_cut FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position);
 SELECT count(*) INTO hc_from FROM public.beta_m6_population(_from,_site,_area,_contract,_project,_city,_position);
 SELECT count(*) INTO hc_to FROM public.beta_m6_population(_to,_site,_area,_contract,_project,_city,_position);
 SELECT count(*) INTO exits FROM public.employees e WHERE e.termination_date BETWEEN _from AND _to AND EXISTS(SELECT 1 FROM public.beta_m6_population(e.termination_date,_site,_area,_contract,_project,_city,_position)p WHERE p.id=e.id);
 avg_hc:=(hc_from+hc_to)/2.0;
 IF public.decision_ok('m6.scheduled_hours') AND public.decision_ok('m6.absence_eligibility') THEN
 WITH daily AS (SELECT p.id AS employee_id,g.d::date AS work_day,public.m6_daily_hours(p.id,g.d::date) AS hours FROM generate_series(_from,_to,interval '1 day')g(d) CROSS JOIN LATERAL public.beta_m6_population(g.d::date,_site,_area,_contract,_project,_city,_position)p), calc AS (
 SELECT d.*,LEAST(d.hours,COALESCE((SELECT sum(public.m6_novelty_day_hours(n.id,d.work_day)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'included_codes' ? t.code),0)) AS eligible,
 LEAST(d.hours,COALESCE((SELECT sum(public.m6_novelty_day_hours(n.id,d.work_day)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'separate_license_codes' ? t.code),0)) AS licenses,
 EXISTS(SELECT 1 FROM public.vacation_requests v WHERE v.employee_id=d.employee_id AND v.state IN ('aprobada','disfrutada') AND d.work_day BETWEEN v.starts_on AND v.ends_on) AS vacation FROM daily d)
 SELECT COALESCE(sum(hours),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN GREATEST(0,LEAST(eligible,hours-licenses)) ELSE 0 END),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN licenses ELSE 0 END),0),COALESCE(bool_or(hours IS NULL),false) INTO sched,abs_h,license_h,missing_hours FROM calc;
 IF missing_hours OR EXISTS(SELECT 1 FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.state='aprobada' AND n.starts_on<>n.ends_on AND n.starts_on<=_to AND n.ends_on>=_from AND (public.decision_value('m6.absence_eligibility')->'included_codes' ? t.code OR public.decision_value('m6.absence_eligibility')->'separate_license_codes' ? t.code) AND EXISTS(SELECT 1 FROM generate_series(GREATEST(n.starts_on,_from),LEAST(n.ends_on,_to),interval '1 day')g(d) WHERE EXISTS(SELECT 1 FROM public.beta_m6_population(g.d::date,_site,_area,_contract,_project,_city,_position) p WHERE p.id=n.employee_id) AND NOT EXISTS(SELECT 1 FROM public.novelty_daily_hours h WHERE h.novelty_id=n.id AND h.day=g.d::date)) AND EXISTS(SELECT 1 FROM public.beta_m6_population(LEAST(n.ends_on,_to),_site,_area,_contract,_project,_city,_position)p WHERE p.id=n.employee_id)) THEN sched:=NULL; END IF;
 END IF;
 req:=public.decision_value('m2.required_documents');
 IF req IS NOT NULL THEN
 SELECT count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM public.m2_document_requirements_at(p.id,_cutoff) r WHERE r.applicable IS NULL OR (r.applicable AND NOT EXISTS(SELECT 1 FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id JOIN LATERAL(SELECT * FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado' AND v.created_at::date<=_cutoff ORDER BY version DESC LIMIT 1)v ON true WHERE d.employee_id=p.id AND c.code=r.code AND d.state='vigente' AND (v.expires_on IS NULL OR v.expires_on>=_cutoff))))),count(*) FILTER(WHERE EXISTS(SELECT 1 FROM public.m2_document_requirements_at(p.id,_cutoff)r WHERE r.applicable IS NULL)) INTO complete,unknown_docs FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p;
 END IF;
 SELECT round(avg(ev.result),2) INTO perf FROM (SELECT cycle_id,employee_id,result FROM public.evaluations UNION ALL SELECT a.cycle_id,a.employee_id,a.result FROM public.academic_evaluations a WHERE NOT EXISTS(SELECT 1 FROM public.evaluations actual WHERE actual.cycle_id=a.cycle_id AND actual.employee_id=a.employee_id AND actual.result IS NOT NULL))ev JOIN public.evaluation_cycles c ON c.id=ev.cycle_id JOIN public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p ON p.id=ev.employee_id WHERE c.published_at IS NOT NULL AND c.published_at::date<=_cutoff AND c.ends_on BETWEEN _from AND _to AND ev.result IS NOT NULL;
 PERFORM public.record_audit(auth.uid(),'report.indicators','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'filters',jsonb_build_object('from',_from,'to',_to,'cutoff',_cutoff,'site',_site,'area',_area,'contract',_contract,'project',_project,'city',_city,'position',_position),'headcount',hc_cut,
 'turnover',CASE WHEN avg_hc=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(exits/avg_hc*100,2),'numerator',exits,'denominator',avg_hc) END,
 'absenteeism',CASE WHEN sched IS NULL THEN jsonb_build_object('value',NULL,'reason','Calendario, jornada o distribución diaria de horas pendientes') WHEN sched=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(abs_h/sched*100,2),'numerator',abs_h,'denominator',sched) END,
 'scheduledHours',sched,'scheduledLicensesHours',license_h,
 'documentIntegrity',CASE WHEN req IS NULL OR unknown_docs>0 THEN jsonb_build_object('value',NULL,'reason','Aplicabilidad documental sin determinar','unknownEmployees',unknown_docs) WHEN hc_cut=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(complete::numeric/hc_cut*100,2),'numerator',complete,'denominator',hc_cut) END,
 'performance',CASE WHEN perf IS NULL THEN jsonb_build_object('value',NULL,'reason','Sin resultados publicados en el periodo') ELSE jsonb_build_object('value',perf) END,
 'filterLabels',jsonb_build_object('site',coalesce((SELECT name FROM public.sites WHERE id=_site),'Todas'),'area',coalesce((SELECT name FROM public.areas WHERE id=_area),'Todas'),'contract',coalesce((SELECT label FROM public.catalogs WHERE id=_contract),'Todos'),'project',coalesce((SELECT name FROM public.company_projects WHERE id=_project),'Todos'),'city',coalesce(_city,'Todas'),'position',coalesce((SELECT name FROM public.positions WHERE id=_position),'Todos')),
 'byContract',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',x.name,'value',x.n) ORDER BY x.name),'[]'::jsonb) FROM (SELECT c.label name,count(*) n FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p JOIN public.catalogs c ON c.id=p.contract_type_id GROUP BY c.label)x),
 'byArea',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',x.name,'value',x.n) ORDER BY x.name),'[]'::jsonb) FROM (SELECT a.name,count(*) n FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p JOIN public.areas a ON a.id=p.area_id GROUP BY a.name)x),
 'byPosition',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',x.name,'value',x.n) ORDER BY x.name),'[]'::jsonb) FROM (SELECT a.name,count(*) n FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p JOIN public.positions a ON a.id=p.position_id GROUP BY a.name)x),
 'noveltyTypes',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',x.name,'value',x.n) ORDER BY x.name),'[]'::jsonb) FROM (SELECT t.label name,count(*) n FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id JOIN public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p ON p.id=n.employee_id WHERE n.state='aprobada' AND n.starts_on<=_to AND n.ends_on>=_from GROUP BY t.label)x),
 'pendingVacations',(SELECT count(*) FROM public.vacation_requests v JOIN public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position)p ON p.id=v.employee_id WHERE v.state IN ('radicada','en_aprobacion') AND v.starts_on<=_to AND v.ends_on>=_from),
 'bySite',(SELECT COALESCE(jsonb_agg(jsonb_build_object('site',s.name,'headcount',(SELECT count(*) FROM public.beta_m6_population(_cutoff,s.id,_area,_contract,_project,_city,_position))) ORDER BY s.name),'[]') FROM public.sites s WHERE (_site IS NULL OR s.id=_site) AND (_city IS NULL OR s.city=_city)));
END $function$;

CREATE OR REPLACE FUNCTION public.beta_m6_detail_rows(_cutoff date, _site uuid, _area uuid, _contract uuid, _project uuid, _city text, _position uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.beta_capability_allowed('reports','detail') OR NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;

 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'report.export_detail','employees',NULL); END IF;
 PERFORM public.record_audit(auth.uid(),'report.export_detail','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'rows',COALESCE((SELECT jsonb_agg(jsonb_build_object('codigo',p.code,'nombre',p.display_name,'sede',s.name,'ciudad',s.city,'proyectos',(SELECT coalesce(string_agg(DISTINCT cp.name,', '),'') FROM public.employee_projects ep JOIN public.company_projects cp ON cp.id=ep.project_id WHERE ep.employee_id=p.id AND ep.starts_on<=_cutoff AND (ep.ends_on IS NULL OR ep.ends_on>=_cutoff)),'area',a.name,'cargo',po.name,'contrato',c.label,'ingreso',p.hire_date,'estado',p.status,'sintetico',p.synthetic) ORDER BY p.code)
  FROM public.beta_m6_population(_cutoff,_site,_area,_contract,_project,_city,_position) p LEFT JOIN public.sites s ON s.id=p.site_id LEFT JOIN public.areas a ON a.id=p.area_id LEFT JOIN public.positions po ON po.id=p.position_id LEFT JOIN public.catalogs c ON c.id=p.contract_type_id),'[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.beta_m6_filters()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.beta_capability_allowed('reports','read') THEN RETURN public.denied(auth.uid(),'permission.denied','reports',NULL); END IF;
 IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.filters','sites',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'sites',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.sites),'areas',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.areas),'projects',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name),'[]'::jsonb) FROM public.company_projects),'cities',(SELECT coalesce(jsonb_agg(city ORDER BY city),'[]'::jsonb) FROM (SELECT DISTINCT city FROM public.sites WHERE city IS NOT NULL AND btrim(city)<>'')x),'positions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name),'[]'::jsonb) FROM public.positions),'contracts',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic)); END $function$;
-- Non-security layout choices are separate from authorization.
CREATE TABLE public.beta_home_layouts(
 role public.alfarh_role PRIMARY KEY,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 show_facts boolean NOT NULL DEFAULT true,show_shortcuts boolean NOT NULL DEFAULT true,show_notices boolean NOT NULL DEFAULT true,
 columns_count integer NOT NULL DEFAULT 3 CHECK(columns_count IN (2,3)),updated_by uuid REFERENCES public.profiles(id),updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.beta_home_layouts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.beta_home_layouts TO service_role;
ALTER TABLE public.beta_home_layouts ENABLE ROW LEVEL SECURITY;
INSERT INTO public.beta_home_layouts(role) VALUES('ti'),('rrhh'),('jefe'),('empleado'),('direccion');
CREATE FUNCTION public.beta_home_layout(_role public.alfarh_role DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.alfarh_role; 
BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'home.layout','company',NULL);END IF;
 IF _role IS NOT NULL AND NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'home.layout','company',NULL);END IF;
 SELECT role INTO r FROM public.user_roles WHERE user_id=auth.uid() LIMIT 1;
 RETURN jsonb_build_object('ok',true,'layout',(SELECT jsonb_build_object('role',role,'revision',revision,'showFacts',show_facts,'showShortcuts',show_shortcuts,'showNotices',show_notices,'columns',columns_count) FROM public.beta_home_layouts WHERE role=coalesce(_role,r)));
END $$;
CREATE FUNCTION public.beta_home_save(_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.alfarh_role:=(_d->>'role')::public.alfarh_role;v integer;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'home.configure','company',NULL);END IF;
 IF NOT (_d ?& ARRAY['revision','showFacts','showShortcuts','showNotices','columns']) OR (_d->>'columns')::integer NOT IN (2,3) OR jsonb_typeof(_d->'showFacts')<>'boolean' OR jsonb_typeof(_d->'showShortcuts')<>'boolean' OR jsonb_typeof(_d->'showNotices')<>'boolean' THEN RETURN jsonb_build_object('ok',false,'error','Configuración inválida.');END IF;
 SELECT revision INTO v FROM public.beta_home_layouts WHERE role=r FOR UPDATE;
 IF v IS DISTINCT FROM (_d->>'revision')::integer THEN RETURN jsonb_build_object('ok',false,'error','La configuración cambió. Recarga antes de guardar.');END IF;
 UPDATE public.beta_home_layouts SET revision=revision+1,show_facts=(_d->>'showFacts')::boolean,show_shortcuts=(_d->>'showShortcuts')::boolean,show_notices=(_d->>'showNotices')::boolean,columns_count=(_d->>'columns')::integer,updated_by=auth.uid(),updated_at=now() WHERE role=r;
 PERFORM public.record_audit(auth.uid(),'home.configure','company',NULL,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.beta_home_layout(public.alfarh_role),public.beta_home_save(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_home_layout(public.alfarh_role),public.beta_home_save(jsonb) TO authenticated;
