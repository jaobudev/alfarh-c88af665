-- REVERSIÓN PREPARADA, NO APLICADA.
-- Usar únicamente mediante una nueva migración versionada y después de aprobar sus eliminaciones.
-- No edita ni borra el journal: la reversión queda registrada como una migración posterior.
-- Guardas: aborta si las funciones Beta ya recibieron datos o configuración que deban conservarse.
DO $$
BEGIN
 IF (SELECT count(*) FROM public.document_template_versions) <> 0 THEN RAISE EXCEPTION 'Reversión detenida: existen plantillas nuevas'; END IF;
 IF (SELECT count(*) FROM public.document_submissions) <> 0 THEN RAISE EXCEPTION 'Reversión detenida: existen envíos nuevos'; END IF;
 IF (SELECT count(*) FROM public.beta_permission_history) <> 0 THEN RAISE EXCEPTION 'Reversión detenida: existen cambios de permisos'; END IF;
 IF EXISTS(SELECT 1 FROM public.beta_home_layouts WHERE revision <> 1) THEN RAISE EXCEPTION 'Reversión detenida: existen cambios de inicio'; END IF;
 IF EXISTS(SELECT 1 FROM public.evaluations WHERE scheduled_on IS NOT NULL OR due_on IS NOT NULL OR observations IS NOT NULL) THEN RAISE EXCEPTION 'Reversión detenida: existen programaciones u observaciones'; END IF;
 IF EXISTS(SELECT 1 FROM public.document_versions WHERE observations IS NOT NULL) THEN RAISE EXCEPTION 'Reversión detenida: existen observaciones documentales'; END IF;
 IF EXISTS(SELECT 1 FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id WHERE c.kind='expediente_type' AND c.code IN ('HOJA_VIDA','OTROS_DOCUMENTOS','DESPRENDIBLE')) THEN RAISE EXCEPTION 'Reversión detenida: las categorías nuevas ya están en uso'; END IF;
END $$;

-- Restaurar primero las funciones previas elimina dependencias de los objetos nuevos.

-- Restaura m2_list_documents
CREATE OR REPLACE FUNCTION public.m2_list_documents(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.can_read_employee(_employee) OR public.acts_as('direccion') THEN RETURN public.denied(auth.uid(),'document.list','document_records',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'document.list','document_records',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'type',c.label,'classification',d.classification,'purpose',d.purpose,'state',d.state,
   'versions',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',v.id,'version',v.version,'expiresOn',v.expires_on,'name',v.original_name,'size',v.size_bytes,'createdAt',v.created_at) ORDER BY v.version DESC),'[]') FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado')) ORDER BY d.created_at DESC)
  FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id WHERE d.employee_id=_employee AND public.m2_can_read_doc(d.id)),'[]'));
END $$;

-- Restaura m5_evaluator_choices
CREATE OR REPLACE FUNCTION public.m5_evaluator_choices(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.evaluator_choices','profiles',NULL); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) THEN RETURN jsonb_build_object('ok',false,'error','Selecciona un empleado.'); END IF;
 RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT p.id,p.display_name name,r.role FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.access_enabled AND (r.role='rrhh' OR (r.role='jefe' AND (EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=_employee AND a.starts_on<=CURRENT_DATE AND (a.ends_on IS NULL OR a.ends_on>=CURRENT_DATE)) OR (NOT EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=_employee) AND EXISTS(SELECT 1 FROM public.employees WHERE id=_employee AND manager_employee_id=p.employee_id))))) ORDER BY p.display_name)x),'[]'::jsonb));
END $$;

-- Restaura m5_admin
CREATE OR REPLACE FUNCTION public.m5_admin(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid:=(_d->>'cycleId')::uuid; c public.evaluation_cycles; total numeric; rid uuid;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.'||_action,'evaluation_cycles',cid); END IF;
 IF cid IS NOT NULL THEN SELECT * INTO c FROM public.evaluation_cycles WHERE id=cid FOR UPDATE; IF c.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ciclo no encontrado.'); END IF; END IF;
 IF _action='competency' THEN INSERT INTO public.competencies(code,label,description,created_by) VALUES(upper(_d->>'code'),_d->>'label',_d->>'description',auth.uid()) RETURNING id INTO rid;
 ELSIF _action='cycle' THEN INSERT INTO public.evaluation_cycles(name,starts_on,ends_on,created_by) VALUES(_d->>'name',(_d->>'startsOn')::date,(_d->>'endsOn')::date,auth.uid()) RETURNING id INTO rid; cid:=rid;
 ELSIF _action='weights' THEN
  IF c.state<>'borrador' THEN RETURN jsonb_build_object('ok',false,'error','Solo se editan ponderaciones en borrador.'); END IF;
  SELECT sum((x->>'weight')::numeric) INTO total FROM jsonb_array_elements(_d->'weights') x;
  IF total IS NULL OR abs(total-100)>0.001 THEN RETURN jsonb_build_object('ok',false,'error','Las ponderaciones deben sumar exactamente 100 % (suma actual: '||COALESCE(total,0)||').'); END IF;
  DELETE FROM public.cycle_competencies WHERE cycle_id=cid;
  INSERT INTO public.cycle_competencies(cycle_id,competency_id,weight) SELECT cid,(x->>'competencyId')::uuid,(x->>'weight')::numeric FROM jsonb_array_elements(_d->'weights') x;
 ELSIF _action='assign' THEN
  IF c.state='cerrado' THEN RETURN jsonb_build_object('ok',false,'error','Ciclo cerrado.'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id=(_d->>'evaluatorId')::uuid AND r.role IN ('jefe','rrhh')) THEN RETURN jsonb_build_object('ok',false,'error','El evaluador debe ser una cuenta con rol Jefatura o RRHH.'); END IF;
  IF EXISTS(SELECT 1 FROM public.profiles WHERE id=(_d->>'evaluatorId')::uuid AND employee_id=(_d->>'employeeId')::uuid) THEN RETURN jsonb_build_object('ok',false,'error','Nadie puede evaluarse a sí mismo.'); END IF;
  INSERT INTO public.evaluations(cycle_id,employee_id,evaluator_id) VALUES(cid,(_d->>'employeeId')::uuid,(_d->>'evaluatorId')::uuid) ON CONFLICT (cycle_id,employee_id) DO UPDATE SET evaluator_id=EXCLUDED.evaluator_id WHERE evaluations.submitted_at IS NULL;
 ELSIF _action='activate' THEN
  IF NOT public.decision_ok('m5.scale') THEN RETURN public.blocked('m5.scale'); END IF;
  IF NOT public.decision_ok('m5.weights') THEN RETURN public.blocked('m5.weights'); END IF;
  SELECT sum(weight) INTO total FROM public.cycle_competencies WHERE cycle_id=cid;
  IF c.state<>'borrador' OR total IS NULL OR abs(total-100)>0.001 THEN RETURN jsonb_build_object('ok',false,'error','El ciclo requiere estado borrador y ponderaciones al 100 %.'); END IF;
  UPDATE public.evaluation_cycles SET state='activo',scale=public.decision_value('m5.scale') WHERE id=cid;
 ELSIF _action='close' THEN IF c.state<>'activo' THEN RETURN jsonb_build_object('ok',false,'error','Solo se cierra un ciclo activo.'); END IF; UPDATE public.evaluation_cycles SET state='cerrado',closed_at=now() WHERE id=cid;
 ELSIF _action='reopen' THEN
  IF c.state<>'cerrado' THEN RETURN jsonb_build_object('ok',false,'error','Solo se reabre un ciclo cerrado.'); END IF;
  IF COALESCE(length(trim(_d->>'reason')),0)<20 THEN RETURN jsonb_build_object('ok',false,'error','La reapertura formal exige justificación (mínimo 20 caracteres).'); END IF;
  UPDATE public.evaluation_cycles SET state='activo',closed_at=NULL,published_at=NULL WHERE id=cid;
 ELSIF _action='publish' THEN IF c.state<>'cerrado' OR c.published_at IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error','Solo se publican ciclos cerrados no publicados.'); END IF; UPDATE public.evaluation_cycles SET published_at=now() WHERE id=cid;
  INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT p.id,'evaluation.published',ev.id FROM public.evaluations ev JOIN public.profiles p ON p.employee_id=ev.employee_id WHERE ev.cycle_id=cid AND ev.result IS NOT NULL ON CONFLICT DO NOTHING;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 IF cid IS NOT NULL THEN INSERT INTO public.cycle_history(cycle_id,action,reason,actor_id) VALUES(cid,_action,_d->>'reason',auth.uid()); END IF;
 PERFORM public.record_audit(auth.uid(),'evaluation.'||_action,'evaluation_cycles',COALESCE(cid,rid),'changed');
 RETURN jsonb_build_object('ok',true,'id',COALESCE(rid,cid));
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','Registro duplicado.'); WHEN check_violation OR not_null_violation OR foreign_key_violation OR invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Datos inválidos.');
END $$;

-- Restaura m5_score
CREATE OR REPLACE FUNCTION public.m5_score(_evaluation uuid,_scores jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev public.evaluations; c public.evaluation_cycles; mn numeric; mx numeric; res numeric; missing integer;
BEGIN
 SELECT * INTO ev FROM public.evaluations WHERE id=_evaluation FOR UPDATE;
 IF ev.id IS NULL OR ev.evaluator_id<>auth.uid() OR NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'evaluation.score','evaluations',_evaluation); END IF;
 SELECT * INTO c FROM public.evaluation_cycles WHERE id=ev.cycle_id;
 IF c.state<>'activo' THEN RETURN jsonb_build_object('ok',false,'error','El ciclo no está activo; resultados protegidos.'); END IF;
 mn:=(c.scale->>'min')::numeric; mx:=(c.scale->>'max')::numeric;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(_scores) s WHERE s.value::numeric<mn OR s.value::numeric>mx OR NOT EXISTS(SELECT 1 FROM public.cycle_competencies WHERE cycle_id=c.id AND competency_id=s.key::uuid)) THEN RETURN jsonb_build_object('ok',false,'error','Puntaje fuera de la escala aprobada o competencia ajena al ciclo.'); END IF;
 SELECT count(*) INTO missing FROM public.cycle_competencies cc WHERE cc.cycle_id=c.id AND NOT _scores ? cc.competency_id::text;
 IF missing>0 THEN RETURN jsonb_build_object('ok',false,'error','Faltan puntajes de '||missing||' competencia(s).'); END IF;
 DELETE FROM public.evaluation_scores WHERE evaluation_id=_evaluation;
 INSERT INTO public.evaluation_scores(evaluation_id,competency_id,score) SELECT _evaluation,key::uuid,value::numeric FROM jsonb_each_text(_scores);
 SELECT round(sum(s.score*cc.weight)/100,2) INTO res FROM public.evaluation_scores s JOIN public.cycle_competencies cc ON cc.competency_id=s.competency_id AND cc.cycle_id=c.id WHERE s.evaluation_id=_evaluation;
 UPDATE public.evaluations SET result=res,submitted_at=now() WHERE id=_evaluation;
 PERFORM public.record_audit(auth.uid(),'evaluation.score','evaluations',_evaluation,'changed');
 RETURN jsonb_build_object('ok',true,'result',res);
EXCEPTION WHEN invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Puntajes inválidos.');
END $$;

-- Restaura m5_overview
CREATE OR REPLACE FUNCTION public.m5_overview() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid:=public.my_employee();
BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('empleado') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'evaluation.read','evaluations',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'decisions',jsonb_build_object('scale',public.decision_ok('m5.scale'),'weights',public.decision_ok('m5.weights')),
  'competencies',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'code',code,'label',label) ORDER BY code),'[]') FROM public.competencies) END,
  'cycles',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'startsOn',c.starts_on,'endsOn',c.ends_on,'state',c.state,'publishedAt',c.published_at,
     'weights',(SELECT COALESCE(jsonb_agg(jsonb_build_object('competencyId',cc.competency_id,'label',k.label,'weight',cc.weight)),'[]') FROM public.cycle_competencies cc JOIN public.competencies k ON k.id=cc.competency_id WHERE cc.cycle_id=c.id),
     'aggregate',CASE WHEN public.acts_as('direccion') OR public.acts_as('rrhh') THEN (SELECT jsonb_build_object('evaluated',count(*) FILTER (WHERE result IS NOT NULL),'average',round(avg(result),2)) FROM public.evaluations WHERE cycle_id=c.id AND (public.acts_as('rrhh') OR c.published_at IS NOT NULL)) END,
     'history',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('action',h.action,'reason',h.reason,'at',h.recorded_at) ORDER BY h.recorded_at),'[]') FROM public.cycle_history h WHERE h.cycle_id=c.id) END) ORDER BY c.starts_on DESC),'[]') FROM public.evaluation_cycles c),
  'evaluations',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',ev.id,'cycleId',ev.cycle_id,'employee',e.display_name,'code',e.code,'result',CASE WHEN public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR c.published_at IS NOT NULL THEN ev.result END,'submittedAt',ev.submitted_at,'mine',ev.employee_id=me,'evaluator',ev.evaluator_id=auth.uid(),
     'scores',CASE WHEN public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR c.published_at IS NOT NULL THEN (SELECT COALESCE(jsonb_object_agg(s.competency_id,s.score),'{}') FROM public.evaluation_scores s WHERE s.evaluation_id=ev.id) END)),'[]')
   FROM public.evaluations ev JOIN public.employees e ON e.id=ev.employee_id JOIN public.evaluation_cycles c ON c.id=ev.cycle_id
   WHERE public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR (ev.employee_id=me AND c.published_at IS NOT NULL)));
END $$;

-- Restaura m1_can_write
CREATE OR REPLACE FUNCTION public.m1_can_write() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.access_ready() AND public.has_role(auth.uid(),'rrhh') $$;

-- Restaura compensation_read
CREATE OR REPLACE FUNCTION public.compensation_read(_employee uuid,_cutoff date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'compensation.read','compensation',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'compensation.read','compensation',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'current',(SELECT jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=_cutoff AND (ends_on IS NULL OR ends_on>=_cutoff) ORDER BY starts_on DESC LIMIT 1),'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'amount',amount::text,'currency',currency,'kind',kind,'from',starts_on,'to',ends_on) ORDER BY starts_on DESC),'[]') FROM public.employee_compensation WHERE employee_id=_employee)); END $$;

-- Restaura compensation_save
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

-- Restaura m2_certificate_data
CREATE OR REPLACE FUNCTION public.m2_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; contract text; company text; tpl jsonb;BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'certificate.generate','employees',_employee); END IF;
 IF NOT public.decision_ok('m2.certificate_template') THEN RETURN public.blocked('m2.certificate_template'); END IF;
 SELECT legal_name INTO company FROM public.company_settings WHERE id;
 SELECT c.code,jsonb_build_object('empresa',company,'nombre',e.display_name,'tipo_documento',e.document_type,'documento',e.document_number,'cargo',p.name,'fecha_ingreso',e.hire_date,'fecha_retiro',e.termination_date,'contrato',c.label,'estado',e.status,'sintetico',e.synthetic) INTO contract,r FROM public.employees e LEFT JOIN public.positions p ON p.id=e.position_id LEFT JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_employee;
 IF r IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ficha no encontrada.'); END IF;
 tpl:=public.decision_value('m2.certificate_template');tpl:=jsonb_set(tpl,'{title}',to_jsonb(CASE WHEN contract='PRESTACION_SERVICIOS' THEN 'Certificación contractual' WHEN contract='APRENDIZAJE' THEN 'Certificación de vínculo de aprendizaje' ELSE 'Certificado laboral' END));tpl:=jsonb_set(tpl,'{body}',to_jsonb(replace(tpl->>'body','Alfa S.A.S.','{empresa}')));
 PERFORM public.record_audit(auth.uid(),'certificate.generate','employees',_employee,'allowed');RETURN jsonb_build_object('ok',true,'data',r,'template',tpl,'contractual',contract='PRESTACION_SERVICIOS'); END $$;

-- Restaura m2_salary_certificate_data
CREATE OR REPLACE FUNCTION public.m2_salary_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; s public.employee_compensation; label text;BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'certificate.compensation','compensation',_employee); END IF;
 SELECT * INTO s FROM public.employee_compensation WHERE employee_id=_employee AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE) ORDER BY starts_on DESC LIMIT 1;
 IF s.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','No hay remuneración vigente válida para esta fecha.'); END IF;
 r:=public.m2_certificate_data(_employee);IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r; END IF;
 label:=CASE s.kind WHEN 'honorarios' THEN 'Honorarios mensuales de referencia' WHEN 'apoyo_aprendizaje' THEN 'Apoyo mensual de aprendizaje' ELSE 'Salario mensual' END;
 r:=jsonb_set(r,'{data}',r->'data'||jsonb_build_object('salario',s.amount::text,'moneda','COP','tipo_remuneracion',label));r:=jsonb_set(r,'{template,body}',to_jsonb((r->'template'->>'body')||E'\n{tipo_remuneracion}: {salario} {moneda}.'));
 PERFORM public.record_audit(auth.uid(),'certificate.compensation','compensation',_employee,'allowed');RETURN r;END $$;

-- Restaura m6_indicators
CREATE OR REPLACE FUNCTION public.m6_indicators(_from date,_to date,_cutoff date,_site uuid,_area uuid,_contract uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hc_cut int;hc_from int;hc_to int;exits int;avg_hc numeric;abs_h numeric;sched numeric;license_h numeric;complete int;unknown_docs int;perf numeric;req jsonb;missing_hours boolean;
BEGIN
 IF NOT(public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.indicators','employees',NULL); END IF;
 IF _to<_from OR _cutoff<_from THEN RETURN jsonb_build_object('ok',false,'error','Periodo o corte incoherente.'); END IF;
 SELECT count(*) INTO hc_cut FROM public.m6_population(_cutoff,_site,_area,_contract);
 SELECT count(*) INTO hc_from FROM public.m6_population(_from,_site,_area,_contract);
 SELECT count(*) INTO hc_to FROM public.m6_population(_to,_site,_area,_contract);
 SELECT count(*) INTO exits FROM public.employees e WHERE e.termination_date BETWEEN _from AND _to AND EXISTS(SELECT 1 FROM public.m6_population(e.termination_date,_site,_area,_contract)p WHERE p.id=e.id);
 avg_hc:=(hc_from+hc_to)/2.0;
 IF public.decision_ok('m6.scheduled_hours') AND public.decision_ok('m6.absence_eligibility') THEN
 WITH daily AS (SELECT p.id AS employee_id,g.d::date AS work_day,public.m6_daily_hours(p.id,g.d::date) AS hours FROM generate_series(_from,_to,interval '1 day')g(d) CROSS JOIN LATERAL public.m6_population(g.d::date,_site,_area,_contract)p), calc AS (
 SELECT d.*,LEAST(d.hours,COALESCE((SELECT sum(n.hours/NULLIF(public.m3_business_days(n.starts_on,n.ends_on),0)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'included_codes' ? t.code),0)) AS eligible,
 LEAST(d.hours,COALESCE((SELECT sum(n.hours/NULLIF(public.m3_business_days(n.starts_on,n.ends_on),0)) FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.employee_id=d.employee_id AND n.state='aprobada' AND d.work_day BETWEEN n.starts_on AND n.ends_on AND public.decision_value('m6.absence_eligibility')->'separate_license_codes' ? t.code),0)) AS licenses,
 EXISTS(SELECT 1 FROM public.vacation_requests v WHERE v.employee_id=d.employee_id AND v.state IN ('aprobada','disfrutada') AND d.work_day BETWEEN v.starts_on AND v.ends_on) AS vacation FROM daily d)
 SELECT COALESCE(sum(hours),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN GREATEST(0,LEAST(eligible,hours-licenses)) ELSE 0 END),0),COALESCE(sum(CASE WHEN hours>0 AND NOT vacation THEN licenses ELSE 0 END),0),COALESCE(bool_or(hours IS NULL),false) INTO sched,abs_h,license_h,missing_hours FROM calc;
 IF missing_hours THEN sched:=NULL; END IF;
 END IF;
 req:=public.decision_value('m2.required_documents');
 IF req IS NOT NULL THEN
 SELECT count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM public.m2_document_requirements(p.id) r WHERE r.applicable IS NULL OR (r.applicable AND NOT EXISTS(SELECT 1 FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id JOIN LATERAL(SELECT * FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado' AND v.created_at::date<=_cutoff ORDER BY version DESC LIMIT 1)v ON true WHERE d.employee_id=p.id AND c.code=r.code AND d.state='vigente' AND (v.expires_on IS NULL OR v.expires_on>=_cutoff))))),count(*) FILTER(WHERE EXISTS(SELECT 1 FROM public.m2_document_requirements(p.id)r WHERE r.applicable IS NULL)) INTO complete,unknown_docs FROM public.m6_population(_cutoff,_site,_area,_contract)p;
 END IF;
 SELECT round(avg(ev.result),2) INTO perf FROM (SELECT cycle_id,employee_id,result FROM public.evaluations UNION ALL SELECT cycle_id,employee_id,result FROM public.academic_evaluations)ev JOIN public.evaluation_cycles c ON c.id=ev.cycle_id JOIN public.m6_population(_cutoff,_site,_area,_contract)p ON p.id=ev.employee_id WHERE c.published_at IS NOT NULL AND c.published_at::date<=_cutoff AND c.ends_on BETWEEN _from AND _to AND ev.result IS NOT NULL;
 PERFORM public.record_audit(auth.uid(),'report.indicators','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'filters',jsonb_build_object('from',_from,'to',_to,'cutoff',_cutoff,'site',_site,'area',_area,'contract',_contract),'headcount',hc_cut,
 'turnover',CASE WHEN avg_hc=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(exits/avg_hc*100,2),'numerator',exits,'denominator',avg_hc) END,
 'absenteeism',CASE WHEN sched IS NULL THEN jsonb_build_object('value',NULL,'reason','Calendario anual o jornada pendientes') WHEN sched=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(abs_h/sched*100,2),'numerator',abs_h,'denominator',sched) END,
 'scheduledHours',sched,'scheduledLicensesHours',license_h,
 'documentIntegrity',CASE WHEN req IS NULL OR unknown_docs>0 THEN jsonb_build_object('value',NULL,'reason','Aplicabilidad documental sin determinar','unknownEmployees',unknown_docs) WHEN hc_cut=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(complete::numeric/hc_cut*100,2),'numerator',complete,'denominator',hc_cut) END,
 'performance',CASE WHEN perf IS NULL THEN jsonb_build_object('value',NULL,'reason','Sin resultados publicados en el periodo') ELSE jsonb_build_object('value',perf) END,
 'bySite',(SELECT COALESCE(jsonb_agg(jsonb_build_object('site',s.name,'headcount',(SELECT count(*) FROM public.m6_population(_cutoff,s.id,_area,_contract))) ORDER BY s.name),'[]') FROM public.sites s WHERE _site IS NULL OR s.id=_site));
END $$;

-- Restaura m6_detail_rows
CREATE OR REPLACE FUNCTION public.m6_detail_rows(_cutoff date,_site uuid,_area uuid,_contract uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'report.export_detail','employees',NULL); END IF;
 PERFORM public.record_audit(auth.uid(),'report.export_detail','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'rows',COALESCE((SELECT jsonb_agg(jsonb_build_object('codigo',p.code,'nombre',p.display_name,'sede',s.name,'area',a.name,'cargo',po.name,'contrato',c.label,'ingreso',p.hire_date,'estado',p.status,'sintetico',p.synthetic) ORDER BY p.code)
  FROM public.m6_population(_cutoff,_site,_area,_contract) p LEFT JOIN public.sites s ON s.id=p.site_id LEFT JOIN public.areas a ON a.id=p.area_id LEFT JOIN public.positions po ON po.id=p.position_id LEFT JOIN public.catalogs c ON c.id=p.contract_type_id),'[]'));
END $$;

-- Restaura m6_filters
CREATE OR REPLACE FUNCTION public.m6_filters() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.filters','sites',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'sites',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.sites),'areas',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.areas),'contracts',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic)); END $$;

-- Restaura employee_card
CREATE OR REPLACE FUNCTION public.employee_card(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.can_read_employee(_id) THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.read','employees',_id,'denied');
  RETURN jsonb_build_object('denied',true);
 END IF;
 SELECT jsonb_build_object('denied',false,'canWrite',public.m1_can_write(),'employee',jsonb_build_object('id',e.id,'code',e.code,'display_name',e.display_name,'given_names',e.given_names,'family_names',e.family_names,
   'document_type',e.document_type,'document_number',public.m1_mask_document(e.id,e.document_number),'status',e.status,'hire_date',e.hire_date,'termination_date',e.termination_date,
   'site_code',s.code,'site',s.name,'area_code',a.code,'area',a.name,'position_code',p.code,'position',p.name,'contract_code',c.code,'contract',c.label,'synthetic',e.synthetic,
   'manager_code',mg.code,'manager',mg.display_name,'qa_hierarchy_root',e.qa_hierarchy_root,'top_hierarchy',p.top_hierarchy),
  'history',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'field',m.field,'previous_value',CASE WHEN m.field='manager_employee_id' THEN (SELECT code FROM public.employees WHERE id::text=m.previous_value) ELSE m.previous_value END,
     'next_value',CASE WHEN m.field='manager_employee_id' THEN (SELECT code FROM public.employees WHERE id::text=m.next_value) ELSE m.next_value END,'actor',coalesce(pr.display_name,'Sistema'),'recorded_at',m.recorded_at) ORDER BY m.recorded_at DESC)
   FROM public.employee_movements m LEFT JOIN public.profiles pr ON pr.id=m.actor_id WHERE m.employee_id=e.id),'[]'::jsonb)) INTO result
 FROM public.employees e JOIN public.sites s ON s.id=e.site_id JOIN public.areas a ON a.id=e.area_id JOIN public.positions p ON p.id=e.position_id JOIN public.catalogs c ON c.id=e.contract_type_id
 LEFT JOIN public.employees mg ON mg.id=e.manager_employee_id WHERE e.id=_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.read','employees',_id,'allowed');
 RETURN COALESCE(result,jsonb_build_object('denied',true));
END $$;

-- Restaura m3_signed
CREATE OR REPLACE FUNCTION public.m3_signed(_id uuid,_version uuid,_verify boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.vacation_requests; ver uuid:=_version;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.signed','vacation_requests',_id); END IF;
 SELECT * INTO v FROM public.vacation_requests WHERE id=_id FOR UPDATE;
 IF v.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Solicitud no encontrada.'); END IF;
 IF _verify THEN
  UPDATE public.vacation_requests SET signed_verified_by=auth.uid(),signed_verified_at=now() WHERE id=_id AND signed_version_id IS NOT NULL AND signed_verified_at IS NULL;
 ELSE
  IF v.letter_generated_at IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Primero debe generarse y descargarse la carta.'); END IF;
  IF ver IS NULL THEN
   SELECT dv.id INTO ver FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id
    WHERE d.employee_id=v.employee_id AND d.purpose='carta_vacaciones' AND d.state='vigente' AND dv.upload_state='cargado' AND dv.created_at>=v.letter_generated_at ORDER BY dv.created_at DESC LIMIT 1;
  END IF;
  UPDATE public.vacation_requests r SET signed_version_id=ver WHERE r.id=_id AND ver IS NOT NULL AND EXISTS(SELECT 1 FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id WHERE dv.id=ver AND dv.upload_state='cargado' AND d.employee_id=r.employee_id AND d.purpose='carta_vacaciones');
 END IF;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No se encontró una carta firmada cargada (propósito "Carta de vacaciones firmada") posterior a la generación.'); END IF;
 PERFORM public.record_audit(auth.uid(),CASE WHEN _verify THEN 'vacation.signed_verified' ELSE 'vacation.signed_attached' END,'vacation_requests',_id,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

-- Restaura m4_transition
CREATE OR REPLACE FUNCTION public.m4_transition(_id uuid,_action text,_reason text,_changes jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n public.novelties; nxt text; fields text[]:='{}';
BEGIN
 SELECT * INTO n FROM public.novelties WHERE id=_id FOR UPDATE; IF n.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Novedad no encontrada.'); END IF;
 IF _action IN ('aprobar','rechazar','en_aprobacion') THEN
  IF NOT (public.acts_as('rrhh') OR public.manages(n.employee_id)) OR n.employee_id=public.my_employee() THEN RETURN public.denied(auth.uid(),'novelty.decide','novelties',_id); END IF;
  IF n.state NOT IN ('radicada','en_aprobacion') THEN RETURN jsonb_build_object('ok',false,'error','Transición no permitida.'); END IF;
  IF _action<>'en_aprobacion' AND (_reason IS NULL OR length(trim(_reason))<5) THEN RETURN jsonb_build_object('ok',false,'error','Indica el motivo de la decisión.'); END IF;
  IF _action='aprobar' AND EXISTS(SELECT 1 FROM public.novelty_types WHERE id=n.type_id AND requires_support) AND n.support_version_id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Falta el soporte obligatorio.'); END IF;
  nxt:=CASE _action WHEN 'aprobar' THEN 'aprobada' WHEN 'rechazar' THEN 'rechazada' ELSE 'en_aprobacion' END;
  UPDATE public.novelties SET state=nxt,decided_by=CASE WHEN nxt<>'en_aprobacion' THEN auth.uid() END,decided_at=CASE WHEN nxt<>'en_aprobacion' THEN now() END,decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='cancelar' THEN
  IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND n.employee_id=public.my_employee() AND n.state IN ('borrador','radicada'))) THEN RETURN public.denied(auth.uid(),'novelty.cancel','novelties',_id); END IF;
  IF n.state IN ('cancelada','rechazada') THEN RETURN jsonb_build_object('ok',false,'error','No se puede cancelar.'); END IF;
  nxt:='cancelada'; UPDATE public.novelties SET state=nxt,decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='corregir' THEN
  IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'novelty.correct','novelties',_id); END IF;
  IF _reason IS NULL OR length(trim(_reason))<10 THEN RETURN jsonb_build_object('ok',false,'error','La corrección requiere motivo (mínimo 10 caracteres).'); END IF;
  IF _changes ? 'hours' THEN fields:=fields||'hours'::text; END IF; IF _changes ? 'startsOn' THEN fields:=fields||'starts_on'::text; END IF; IF _changes ? 'endsOn' THEN fields:=fields||'ends_on'::text; END IF; IF _changes ? 'supportVersionId' THEN fields:=fields||'support_version_id'::text; END IF;
  UPDATE public.novelties SET hours=COALESCE((_changes->>'hours')::numeric,hours),starts_on=COALESCE((_changes->>'startsOn')::date,starts_on),ends_on=COALESCE((_changes->>'endsOn')::date,ends_on),support_version_id=COALESCE((_changes->>'supportVersionId')::uuid,support_version_id),updated_at=now() WHERE id=_id;
  nxt:=n.state;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 INSERT INTO public.novelty_history(novelty_id,action,from_state,to_state,changed_fields,actor_id,reason) VALUES(_id,_action,n.state,nxt,fields,auth.uid(),_reason);
 INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT id,'novelty.'||nxt,_id FROM public.profiles WHERE employee_id=n.employee_id AND _action<>'corregir' ON CONFLICT DO NOTHING;
 PERFORM public.record_audit(auth.uid(),'novelty.'||_action,'novelties',_id,'changed');
 RETURN jsonb_build_object('ok',true,'state',nxt);
EXCEPTION WHEN check_violation THEN RETURN jsonb_build_object('ok',false,'error','Corrección inválida.');
END $$;

-- Funciones nuevas, sin identidades, Auth, Storage ni programaciones instaladas.
DROP FUNCTION public.beta_scheduled_expiry_tick();
DROP FUNCTION public.beta_home_layout(public.alfarh_role);
DROP FUNCTION public.beta_home_save(jsonb);
DROP FUNCTION public.beta_permission_matrix();
DROP FUNCTION public.beta_permission_set(public.alfarh_role,uuid,boolean,boolean,text);
DROP FUNCTION public.beta_m6_indicators(date,date,date,uuid,uuid,uuid,uuid,text,uuid);
DROP FUNCTION public.beta_m6_detail_rows(date,uuid,uuid,uuid,uuid,text,uuid);
DROP FUNCTION public.beta_m6_filters();
DROP FUNCTION public.beta_m6_population(date,uuid,uuid,uuid,uuid,text,uuid);
DROP FUNCTION public.beta_submission_prepare(uuid,text,uuid,text,text,bigint,text);
DROP FUNCTION public.beta_submission_finish(uuid,uuid,uuid,text,boolean);
DROP FUNCTION public.beta_submission_list(integer,text);
DROP FUNCTION public.beta_submission_download(uuid);
DROP FUNCTION public.beta_submission_review(uuid,boolean,text);
DROP FUNCTION public.beta_evaluation_score(uuid,jsonb,text);
DROP FUNCTION public.beta_evaluation_reminders();
DROP FUNCTION public.beta_evaluator_allowed(uuid,uuid);
DROP FUNCTION public.beta_template_list();
DROP FUNCTION public.beta_template_save(jsonb);
DROP FUNCTION public.beta_document_data(text,uuid);
DROP FUNCTION public.beta_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date,text);
DROP FUNCTION public.beta_history_label(text,text);
DROP FUNCTION public.beta_capability_allowed(text,text);

DROP TABLE public.beta_home_layouts;
DROP TABLE public.beta_permission_history;
DROP TABLE public.beta_permission_options;
DROP TABLE public.document_submissions;
DROP TABLE public.document_template_versions;
ALTER TABLE public.evaluations DROP COLUMN scheduled_on, DROP COLUMN due_on, DROP COLUMN observations;
ALTER TABLE public.document_versions DROP COLUMN observations;

-- Se retiran únicamente asignaciones y catálogos ausentes antes de 0041–0047.
DELETE FROM public.role_permissions rp USING public.permissions p
 WHERE p.id=rp.permission_id AND rp.role='rrhh' AND p.resource='reports' AND p.action='read' AND p.data_scope='aggregate';
DELETE FROM public.role_permissions rp USING public.permissions p
 WHERE p.id=rp.permission_id AND (p.resource,p.action,p.data_scope) IN (
 ('employees','manage','all'),('compensation','read','all'),('compensation','read','own'),
 ('compensation','write','all'),('certificates','generate','all'),('certificates','generate','own'),
 ('certificates','salary','all'),('reports','detail','all'));
DELETE FROM public.permissions WHERE (resource,action,data_scope) IN (
 ('employees','manage','all'),('compensation','read','all'),('compensation','read','own'),
 ('compensation','write','all'),('certificates','generate','all'),('certificates','generate','own'),
 ('certificates','salary','all'),('reports','detail','all'));
DELETE FROM public.catalogs WHERE kind='expediente_type' AND code IN ('HOJA_VIDA','OTROS_DOCUMENTOS','DESPRENDIBLE');

-- La revocación de acceso directo a evaluation_scores se conserva como endurecimiento de seguridad.
DO $$
BEGIN
 IF to_regclass('public.document_template_versions') IS NOT NULL OR to_regclass('public.document_submissions') IS NOT NULL OR to_regclass('public.beta_permission_options') IS NOT NULL OR to_regclass('public.beta_permission_history') IS NOT NULL OR to_regclass('public.beta_home_layouts') IS NOT NULL THEN RAISE EXCEPTION 'Reversión incompleta'; END IF;
 IF to_regprocedure('public.m6_indicators(date,uuid,uuid,uuid,uuid,uuid,uuid)') IS NULL OR to_regprocedure('public.m5_admin(text,jsonb)') IS NULL OR to_regprocedure('public.employee_card(uuid)') IS NULL THEN RAISE EXCEPTION 'Funciones previas no restauradas'; END IF;
END $$;
