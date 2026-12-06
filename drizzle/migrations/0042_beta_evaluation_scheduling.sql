-- Candidate migration; preserve existing evaluations and approved cycle policies.
ALTER TABLE public.evaluations ADD COLUMN scheduled_on date, ADD COLUMN due_on date, ADD COLUMN observations text;
ALTER TABLE public.evaluations ADD CONSTRAINT evaluation_schedule_order CHECK ((scheduled_on IS NULL AND due_on IS NULL) OR (scheduled_on IS NOT NULL AND due_on IS NOT NULL AND due_on>=scheduled_on));
ALTER TABLE public.evaluations ADD CONSTRAINT evaluation_observations_length CHECK (observations IS NULL OR length(observations)<=2000);
CREATE INDEX evaluation_due_pending ON public.evaluations(due_on,cycle_id) WHERE submitted_at IS NULL AND due_on IS NOT NULL;
REVOKE ALL ON public.evaluation_scores FROM PUBLIC,anon,authenticated;
-- Evaluator selection and write authorization share the same scope.
CREATE FUNCTION public.beta_evaluator_allowed(_evaluator uuid,_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(
 SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id
 JOIN public.employees e ON e.id=_employee
 WHERE p.id=_evaluator AND p.access_enabled AND p.employee_id IS DISTINCT FROM _employee
 AND (r.role='rrhh' OR (r.role='jefe' AND (
 EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=e.id AND a.starts_on<=CURRENT_DATE AND (a.ends_on IS NULL OR a.ends_on>=CURRENT_DATE))
 OR (NOT EXISTS(SELECT 1 FROM public.assignments a WHERE a.manager_user_id=p.id AND a.employee_id=e.id) AND e.manager_employee_id=p.employee_id)))))
$$;
REVOKE ALL ON FUNCTION public.beta_evaluator_allowed(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_evaluator_allowed(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.m5_evaluator_choices(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.evaluator_choices','profiles',NULL); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) THEN RETURN jsonb_build_object('ok',false,'error','Selecciona un empleado.'); END IF;
 RETURN jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT p.id,p.display_name name,r.role FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE public.beta_evaluator_allowed(p.id,_employee) AND r.role IN ('rrhh','jefe') ORDER BY p.display_name)x),'[]'::jsonb));
END $function$;
CREATE OR REPLACE FUNCTION public.m5_admin(_action text, _d jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cid uuid:=(_d->>'cycleId')::uuid; c public.evaluation_cycles; total numeric; rid uuid; scheduled date; due date; recipient uuid; evaluator uuid; employee uuid;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.'||_action,'evaluation_cycles',cid); END IF;
 IF cid IS NOT NULL THEN SELECT * INTO c FROM public.evaluation_cycles WHERE id=cid FOR UPDATE; IF c.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ciclo no encontrado.'); END IF; END IF;
 IF _action='competency' THEN INSERT INTO public.competencies(code,label,description,created_by) VALUES(upper(_d->>'code'),_d->>'label',_d->>'description',auth.uid()) RETURNING id INTO rid;
 ELSIF _action='cycle' THEN INSERT INTO public.evaluation_cycles(name,starts_on,ends_on,created_by) VALUES(_d->>'name',(_d->>'startsOn')::date,(_d->>'endsOn')::date,auth.uid()) RETURNING id INTO rid; cid:=rid; INSERT INTO public.cycle_competencies(cycle_id,competency_id,weight) SELECT cid,k.id,(x->>'weight')::numeric FROM jsonb_array_elements(public.decision_value('m5.weights')->'weights')x JOIN public.competencies k ON k.code=x->>'code';
 ELSIF _action='weights' THEN
  IF c.state<>'borrador' THEN RETURN jsonb_build_object('ok',false,'error','Solo se editan ponderaciones en borrador.'); END IF;
  SELECT sum((x->>'weight')::numeric) INTO total FROM jsonb_array_elements(_d->'weights') x;
  IF total IS NULL OR abs(total-100)>0.001 THEN RETURN jsonb_build_object('ok',false,'error','Las ponderaciones deben sumar exactamente 100 % (suma actual: '||COALESCE(total,0)||').'); END IF;
  DELETE FROM public.cycle_competencies WHERE cycle_id=cid;
  INSERT INTO public.cycle_competencies(cycle_id,competency_id,weight) SELECT cid,(x->>'competencyId')::uuid,(x->>'weight')::numeric FROM jsonb_array_elements(_d->'weights') x;
 ELSIF _action='assign' THEN
  IF c.id IS NULL OR c.state='cerrado' THEN RETURN jsonb_build_object('ok',false,'error','Selecciona un ciclo que no esté cerrado.'); END IF;
  employee:=(_d->>'employeeId')::uuid; evaluator:=(_d->>'evaluatorId')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=employee AND status='activo') OR NOT public.beta_evaluator_allowed(evaluator,employee) THEN RETURN jsonb_build_object('ok',false,'error','Empleado activo o evaluador autorizado no disponible.');END IF;
  scheduled:=nullif(_d->>'scheduledOn','')::date; due:=nullif(_d->>'dueOn','')::date;
  IF (scheduled IS NULL)<>(due IS NULL) OR (scheduled IS NOT NULL AND (scheduled<c.starts_on OR scheduled>due OR due>c.ends_on)) THEN RETURN jsonb_build_object('ok',false,'error','Las fechas deben estar dentro del ciclo y en orden.');END IF;
  -- Legacy clients may omit dates. Never erase an existing schedule.
  INSERT INTO public.evaluations(cycle_id,employee_id,evaluator_id,scheduled_on,due_on) VALUES(cid,employee,evaluator,scheduled,due)
   ON CONFLICT(cycle_id,employee_id) DO UPDATE SET evaluator_id=EXCLUDED.evaluator_id,scheduled_on=coalesce(EXCLUDED.scheduled_on,evaluations.scheduled_on),due_on=coalesce(EXCLUDED.due_on,evaluations.due_on)
   WHERE evaluations.submitted_at IS NULL RETURNING id INTO rid;
  IF rid IS NULL THEN RETURN jsonb_build_object('ok',false,'error','La evaluación ya fue registrada y no puede reasignarse.');END IF;
  PERFORM public.beta_notify(evaluator,'evaluation.scheduled',rid,'evaluation.scheduled:'||rid::text);
  FOR recipient IN SELECT p.id FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.employee_id=employee AND ur.role='empleado' LOOP
   PERFORM public.beta_notify(recipient,'evaluation.scheduled',rid,'evaluation.scheduled:'||rid::text);
  END LOOP;
 ELSIF _action='activate' THEN
  IF NOT public.decision_ok('m5.scale') THEN RETURN public.blocked('m5.scale'); END IF;
  IF NOT public.decision_ok('m5.weights') THEN RETURN public.blocked('m5.weights'); END IF;
  IF EXISTS(SELECT 1 FROM public.cycle_competencies cc JOIN public.competencies k ON k.id=cc.competency_id WHERE cc.cycle_id=cid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.decision_value('m5.weights')->'weights')x WHERE x->>'code'=k.code AND (x->>'weight')::numeric=cc.weight)) OR (SELECT count(*) FROM public.cycle_competencies WHERE cycle_id=cid)<>jsonb_array_length(public.decision_value('m5.weights')->'weights') THEN RETURN jsonb_build_object('ok',false,'error','Las ponderaciones deben coincidir con la decisión aprobada.'); END IF; SELECT sum(weight) INTO total FROM public.cycle_competencies WHERE cycle_id=cid;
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
END $function$;
CREATE OR REPLACE FUNCTION public.m5_score(_evaluation uuid, _scores jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE ev public.evaluations; c public.evaluation_cycles; mn numeric; mx numeric; res numeric; missing integer; cid uuid; recipient uuid;
BEGIN
 SELECT cycle_id INTO cid FROM public.evaluations WHERE id=_evaluation;
 SELECT * INTO c FROM public.evaluation_cycles WHERE id=cid FOR UPDATE;
 SELECT * INTO ev FROM public.evaluations WHERE id=_evaluation FOR UPDATE;
 IF ev.id IS NULL OR ev.evaluator_id<>auth.uid() OR NOT public.access_ready() OR NOT public.beta_evaluator_allowed(auth.uid(),ev.employee_id) THEN RETURN public.denied(auth.uid(),'evaluation.score','evaluations',_evaluation); END IF;
 IF c.state IS DISTINCT FROM 'activo' OR c.published_at IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error','El ciclo no está activo; resultados protegidos.'); END IF;
 mn:=(c.scale->>'min')::numeric; mx:=(c.scale->>'max')::numeric;
 IF mn IS NULL OR mx IS NULL OR mn>mx OR _scores IS NULL OR jsonb_typeof(_scores)<>'object' OR NOT EXISTS(SELECT 1 FROM public.cycle_competencies WHERE cycle_id=c.id) THEN RETURN jsonb_build_object('ok',false,'error','Escala, competencias o puntajes no disponibles.');END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(_scores) s WHERE s.value IS NULL OR s.value::numeric<mn OR s.value::numeric>mx OR NOT EXISTS(SELECT 1 FROM public.cycle_competencies WHERE cycle_id=c.id AND competency_id=s.key::uuid)) THEN RETURN jsonb_build_object('ok',false,'error','Puntaje fuera de la escala aprobada o competencia ajena al ciclo.'); END IF;
 SELECT count(*) INTO missing FROM public.cycle_competencies cc WHERE cc.cycle_id=c.id AND NOT _scores ? cc.competency_id::text;
 IF missing>0 THEN RETURN jsonb_build_object('ok',false,'error','Faltan puntajes de '||missing||' competencia(s).'); END IF;
 DELETE FROM public.evaluation_scores WHERE evaluation_id=_evaluation;
 INSERT INTO public.evaluation_scores(evaluation_id,competency_id,score) SELECT _evaluation,key::uuid,value::numeric FROM jsonb_each_text(_scores);
 SELECT round(sum(s.score*cc.weight)/100,2) INTO res FROM public.evaluation_scores s JOIN public.cycle_competencies cc ON cc.competency_id=s.competency_id AND cc.cycle_id=c.id WHERE s.evaluation_id=_evaluation;
 UPDATE public.evaluations SET result=res,submitted_at=now() WHERE id=_evaluation;
 FOR recipient IN SELECT user_id FROM public.user_roles WHERE role='rrhh' LOOP PERFORM public.beta_notify(recipient,'evaluation.completed',_evaluation,'evaluation.completed:'||_evaluation::text);END LOOP;
 PERFORM public.record_audit(auth.uid(),'evaluation.score','evaluations',_evaluation,'changed');
 RETURN jsonb_build_object('ok',true,'result',res);
EXCEPTION WHEN invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Puntajes inválidos.');
END $function$;
CREATE OR REPLACE FUNCTION public.m5_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE me uuid:=public.my_employee();
BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('empleado') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'evaluation.read','evaluations',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'decisions',jsonb_build_object('scale',public.decision_ok('m5.scale'),'weights',public.decision_ok('m5.weights')),
  'competencies',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'code',code,'label',label) ORDER BY code),'[]') FROM public.competencies) END,
  'cycles',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'startsOn',c.starts_on,'endsOn',c.ends_on,'state',c.state,'publishedAt',c.published_at,'scale',c.scale,
     'weights',(SELECT COALESCE(jsonb_agg(jsonb_build_object('competencyId',cc.competency_id,'label',k.label,'weight',cc.weight)),'[]') FROM public.cycle_competencies cc JOIN public.competencies k ON k.id=cc.competency_id WHERE cc.cycle_id=c.id),
     'aggregate',CASE WHEN public.acts_as('direccion') OR public.acts_as('rrhh') THEN (SELECT jsonb_build_object('evaluated',count(*) FILTER (WHERE result IS NOT NULL),'average',round(avg(result),2)) FROM public.evaluations WHERE cycle_id=c.id AND (public.acts_as('rrhh') OR c.published_at IS NOT NULL)) END,
     'history',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('action',h.action,'reason',h.reason,'at',h.recorded_at) ORDER BY h.recorded_at),'[]') FROM public.cycle_history h WHERE h.cycle_id=c.id) END) ORDER BY c.starts_on DESC),'[]') FROM public.evaluation_cycles c),
  'evaluations',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',ev.id,'cycleId',ev.cycle_id,'employee',e.display_name,'code',e.code,'result',CASE WHEN public.acts_as('rrhh') OR (ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id)) OR (public.acts_as('empleado') AND ev.employee_id=me AND c.published_at IS NOT NULL) THEN ev.result END,'submittedAt',CASE WHEN public.acts_as('rrhh') OR (ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id)) OR (public.acts_as('empleado') AND ev.employee_id=me AND c.published_at IS NOT NULL) THEN ev.submitted_at END,'mine',coalesce(ev.employee_id=me,false),'evaluator',ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id),'scheduledOn',ev.scheduled_on,'dueOn',ev.due_on,'observations',CASE WHEN public.acts_as('rrhh') OR (ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id)) OR (public.acts_as('empleado') AND ev.employee_id=me AND c.published_at IS NOT NULL) THEN ev.observations END,
     'scores',CASE WHEN public.acts_as('rrhh') OR (ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id)) OR (public.acts_as('empleado') AND ev.employee_id=me AND c.published_at IS NOT NULL) THEN (SELECT COALESCE(jsonb_object_agg(s.competency_id,s.score),'{}') FROM public.evaluation_scores s WHERE s.evaluation_id=ev.id) END)),'[]')
   FROM public.evaluations ev JOIN public.employees e ON e.id=ev.employee_id JOIN public.evaluation_cycles c ON c.id=ev.cycle_id
   WHERE public.acts_as('rrhh') OR (ev.evaluator_id=auth.uid() AND public.beta_evaluator_allowed(auth.uid(),ev.employee_id)) OR (public.acts_as('empleado') AND ev.employee_id=me AND (c.published_at IS NOT NULL OR (ev.scheduled_on IS NOT NULL AND c.state='activo')))));
END $function$;
CREATE FUNCTION public.beta_evaluation_score(_evaluation uuid,_scores jsonb,_observations text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb;
BEGIN
 IF length(coalesce(_observations,''))>2000 THEN RETURN jsonb_build_object('ok',false,'error','Observaciones demasiado extensas.');END IF;
 -- m5_score owns evaluator scope, cycle lock, scale and transactional calculation.
 r:=public.m5_score(_evaluation,_scores);
 IF coalesce((r->>'ok')::boolean,false) THEN UPDATE public.evaluations SET observations=nullif(btrim(_observations),'') WHERE id=_evaluation;END IF;
 RETURN r;
END $$;
CREATE FUNCTION public.beta_evaluation_reminders() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e record; recipient uuid; today date:=(now() AT TIME ZONE 'America/Bogota')::date; examined integer:=0;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.reminders','evaluations',NULL);END IF;
 -- Due-date and overdue checks; no invented advance window or scheduler.
 FOR e IN SELECT ev.id,ev.evaluator_id,ev.employee_id FROM public.evaluations ev JOIN public.evaluation_cycles c ON c.id=ev.cycle_id WHERE c.state='activo' AND ev.submitted_at IS NULL AND ev.due_on<=today ORDER BY ev.id LOOP
  IF public.beta_evaluator_allowed(e.evaluator_id,e.employee_id) THEN PERFORM public.beta_notify(e.evaluator_id,'evaluation.due',e.id,'evaluation.due:'||e.id::text);END IF;
  FOR recipient IN SELECT p.id FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE ur.role='rrhh' OR (ur.role='empleado' AND p.employee_id=e.employee_id) LOOP
    PERFORM public.beta_notify(recipient,'evaluation.due',e.id,'evaluation.due:'||e.id::text);
  END LOOP;
  examined:=examined+1;
 END LOOP;
 PERFORM public.record_audit(auth.uid(),'evaluation.reminders','evaluations',NULL,'changed');
 RETURN jsonb_build_object('ok',true,'examined',examined);
END $$;
REVOKE ALL ON FUNCTION public.beta_evaluation_score(uuid,jsonb,text),public.beta_evaluation_reminders() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_evaluation_score(uuid,jsonb,text),public.beta_evaluation_reminders() TO authenticated;
