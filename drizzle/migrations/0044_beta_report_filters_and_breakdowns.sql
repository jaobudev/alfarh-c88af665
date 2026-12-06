-- Candidate. No data replacement; original M6 RPCs remain available to legacy clients.
-- Internal population helper preserves historical area, position, contract and site from M6.
CREATE FUNCTION public.beta_m6_population(_cutoff date,_site uuid,_area uuid,_contract uuid,_project uuid,_city text,_position uuid)
RETURNS SETOF public.employees LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.* FROM public.m6_population(_cutoff,_site,_area,_contract)p
 WHERE (_position IS NULL OR p.position_id=_position)
 AND (_city IS NULL OR EXISTS(SELECT 1 FROM public.sites s WHERE s.id=p.site_id AND s.city=_city))
 AND (_project IS NULL OR EXISTS(SELECT 1 FROM public.employee_projects ep WHERE ep.employee_id=p.id AND ep.project_id=_project AND ep.starts_on<=_cutoff AND (ep.ends_on IS NULL OR ep.ends_on>=_cutoff)))
$$;
REVOKE ALL ON FUNCTION public.beta_m6_population(date,uuid,uuid,uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_m6_population(date,uuid,uuid,uuid,uuid,text,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.beta_m6_indicators(_from date, _to date, _cutoff date, _site uuid, _area uuid, _contract uuid, _project uuid, _city text, _position uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE hc_cut int;hc_from int;hc_to int;exits int;avg_hc numeric;abs_h numeric;sched numeric;license_h numeric;complete int;unknown_docs int;perf numeric;req jsonb;missing_hours boolean;
BEGIN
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
BEGIN IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.filters','sites',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'sites',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.sites),'areas',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.areas),'projects',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name),'[]'::jsonb) FROM public.company_projects),'cities',(SELECT coalesce(jsonb_agg(city ORDER BY city),'[]'::jsonb) FROM (SELECT DISTINCT city FROM public.sites WHERE city IS NOT NULL AND btrim(city)<>'')x),'positions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name),'[]'::jsonb) FROM public.positions),'contracts',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic)); END $function$;
REVOKE ALL ON FUNCTION public.beta_m6_indicators(date,date,date,uuid,uuid,uuid,uuid,text,uuid),public.beta_m6_detail_rows(date,uuid,uuid,uuid,uuid,text,uuid),public.beta_m6_filters() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_m6_indicators(date,date,date,uuid,uuid,uuid,uuid,text,uuid),public.beta_m6_detail_rows(date,uuid,uuid,uuid,uuid,text,uuid),public.beta_m6_filters() TO authenticated;
