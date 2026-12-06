-- Candidate: do not rewrite historical values. Resolve catalog labels at read time.
CREATE FUNCTION public.beta_history_label(_field text,_value text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE label text;
BEGIN
 IF _value IS NULL OR _value='' THEN RETURN _value;END IF;
 CASE _field
 WHEN 'site_id' THEN SELECT s.name INTO label FROM public.sites s WHERE s.id::text=_value;
 WHEN 'area_id' THEN SELECT a.name INTO label FROM public.areas a WHERE a.id::text=_value;
 WHEN 'position_id' THEN SELECT p.name INTO label FROM public.positions p WHERE p.id::text=_value;
 WHEN 'contract_type_id' THEN SELECT c.label INTO label FROM public.catalogs c WHERE c.id::text=_value;
 WHEN 'manager_employee_id' THEN SELECT e.code||' · '||e.display_name INTO label FROM public.employees e WHERE e.id::text=_value;
 ELSE RETURN _value;
 END CASE;
 RETURN coalesce(label,'Referencia histórica no disponible');
END $$;
REVOKE ALL ON FUNCTION public.beta_history_label(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_history_label(text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.employee_card(_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  'history',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'field',m.field,'previous_value',public.beta_history_label(m.field,m.previous_value),
     'next_value',public.beta_history_label(m.field,m.next_value),'actor',coalesce(pr.display_name,'Sistema'),'recorded_at',m.recorded_at) ORDER BY m.recorded_at DESC)
   FROM public.employee_movements m LEFT JOIN public.profiles pr ON pr.id=m.actor_id WHERE m.employee_id=e.id),'[]'::jsonb)) INTO result
 FROM public.employees e JOIN public.sites s ON s.id=e.site_id JOIN public.areas a ON a.id=e.area_id JOIN public.positions p ON p.id=e.position_id JOIN public.catalogs c ON c.id=e.contract_type_id
 LEFT JOIN public.employees mg ON mg.id=e.manager_employee_id WHERE e.id=_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.read','employees',_id,'allowed');
 RETURN COALESCE(result,jsonb_build_object('denied',true));
END $function$;
CREATE OR REPLACE FUNCTION public.m3_signed(_id uuid, _version uuid, _verify boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v public.vacation_requests; ver uuid:=_version;
BEGIN
 IF _verify IS NULL OR NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.signed','vacation_requests',_id); END IF;
 SELECT * INTO v FROM public.vacation_requests WHERE id=_id FOR UPDATE;
 IF v.id IS NULL OR v.state NOT IN ('aprobada','disfrutada') THEN RETURN jsonb_build_object('ok',false,'error','La solicitud no admite carta firmada.'); END IF;
 IF _verify THEN
  UPDATE public.vacation_requests SET signed_verified_by=auth.uid(),signed_verified_at=now() WHERE id=_id AND signed_version_id IS NOT NULL AND signed_verified_at IS NULL;
 ELSE
  IF v.letter_generated_at IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Primero debe generarse y descargarse la carta.'); END IF;
  IF ver IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Selecciona expresamente la versión de la carta firmada.');END IF;
  IF v.signed_verified_at IS NOT NULL OR (v.signed_version_id IS NOT NULL AND v.signed_version_id<>ver) THEN RETURN jsonb_build_object('ok',false,'error','La carta vinculada ya está protegida.');END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('vacation-letter:'||ver::text,0));
  IF EXISTS(SELECT 1 FROM public.vacation_requests WHERE signed_version_id=ver AND id<>_id) OR EXISTS(SELECT 1 FROM public.document_submissions d WHERE d.version_id=ver AND (d.kind<>'carta_vacaciones' OR d.resource_id IS DISTINCT FROM _id)) THEN RETURN jsonb_build_object('ok',false,'error','La carta pertenece a otro trámite.');END IF;
  UPDATE public.vacation_requests r SET signed_version_id=ver WHERE r.id=_id AND EXISTS(SELECT 1 FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id WHERE dv.id=ver AND dv.upload_state='cargado' AND d.state='vigente' AND dv.created_at>=v.letter_generated_at AND d.employee_id=r.employee_id AND d.purpose='carta_vacaciones');
 END IF;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No se encontró una carta firmada cargada (propósito "Carta de vacaciones firmada") posterior a la generación.'); END IF;
 PERFORM public.record_audit(auth.uid(),CASE WHEN _verify THEN 'vacation.signed_verified' ELSE 'vacation.signed_attached' END,'vacation_requests',_id,'changed');
 RETURN jsonb_build_object('ok',true);
END $function$;
CREATE OR REPLACE FUNCTION public.m4_transition(_id uuid, _action text, _reason text, _changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  IF _changes ? 'supportVersionId' THEN
   IF nullif(_changes->>'supportVersionId','') IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Selecciona expresamente una versión de soporte.');END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('novelty-support:'||(_changes->>'supportVersionId'),0));
   IF EXISTS(SELECT 1 FROM public.novelties other WHERE other.id<>_id AND other.support_version_id=(_changes->>'supportVersionId')::uuid) THEN RETURN jsonb_build_object('ok',false,'error','El soporte pertenece a otra novedad.');END IF;
   IF NOT EXISTS(SELECT 1 FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id WHERE dv.id=(_changes->>'supportVersionId')::uuid AND dv.upload_state='cargado' AND d.state='vigente' AND d.employee_id=n.employee_id AND d.purpose='soporte_novedad') OR EXISTS(SELECT 1 FROM public.document_submissions d WHERE d.version_id=(_changes->>'supportVersionId')::uuid AND (d.kind<>'soporte_novedad' OR d.resource_id IS DISTINCT FROM _id)) THEN RETURN jsonb_build_object('ok',false,'error','El soporte no corresponde a esta novedad.');END IF;
  END IF;
  IF _changes ? 'hours' THEN fields:=fields||'hours'::text; END IF; IF _changes ? 'startsOn' THEN fields:=fields||'starts_on'::text; END IF; IF _changes ? 'endsOn' THEN fields:=fields||'ends_on'::text; END IF; IF _changes ? 'supportVersionId' THEN fields:=fields||'support_version_id'::text; END IF;
  UPDATE public.novelties SET hours=COALESCE((_changes->>'hours')::numeric,hours),starts_on=COALESCE((_changes->>'startsOn')::date,starts_on),ends_on=COALESCE((_changes->>'endsOn')::date,ends_on),support_version_id=COALESCE((_changes->>'supportVersionId')::uuid,support_version_id),updated_at=now() WHERE id=_id;
  nxt:=n.state;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 INSERT INTO public.novelty_history(novelty_id,action,from_state,to_state,changed_fields,actor_id,reason) VALUES(_id,_action,n.state,nxt,fields,auth.uid(),_reason);
 INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT id,'novelty.'||nxt,_id FROM public.profiles WHERE employee_id=n.employee_id AND _action<>'corregir' ON CONFLICT DO NOTHING;
 PERFORM public.record_audit(auth.uid(),'novelty.'||_action,'novelties',_id,'changed');
 RETURN jsonb_build_object('ok',true,'state',nxt);
EXCEPTION WHEN check_violation THEN RETURN jsonb_build_object('ok',false,'error','Corrección inválida.');
END $function$;
