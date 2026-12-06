-- Candidate; requires 0041, existing 0033 notification helpers.
CREATE TABLE public.document_submissions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES public.profiles(id),
 employee_id uuid NOT NULL REFERENCES public.employees(id),
 request_key uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('identificacion','contrato','eps','arl','pension','hoja_vida','desprendible','otro','carta_vacaciones','soporte_novedad')),
 resource_id uuid,
 original_name text NOT NULL CHECK(length(original_name) BETWEEN 5 AND 180),
 observations text NOT NULL DEFAULT '' CHECK(length(observations)<=500),
 storage_path text NOT NULL UNIQUE,
 size_bytes bigint NOT NULL CHECK(size_bytes>0 AND size_bytes<=10485760),
 sha256 text NOT NULL CHECK(sha256~'^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'pendiente' CHECK(state IN ('pendiente','recibido','fallido','aceptado','rechazado')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,reviewed_by uuid REFERENCES public.profiles(id),review_reason text CHECK(length(review_reason)<=500),
 version_id uuid UNIQUE REFERENCES public.document_versions(id),
 UNIQUE(owner_id,request_key),
 CHECK((kind IN ('carta_vacaciones','soporte_novedad'))=(resource_id IS NOT NULL))
);
REVOKE ALL ON public.document_submissions FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.document_submissions TO service_role;
ALTER TABLE public.document_submissions ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_submissions_state_idx ON public.document_submissions(state,created_at DESC);
CREATE INDEX document_submissions_owner_idx ON public.document_submissions(owner_id,created_at DESC);
INSERT INTO public.catalogs(kind,code,label,synthetic,active) VALUES ('expediente_type','DESPRENDIBLE','Desprendible de nómina',false,true) ON CONFLICT DO NOTHING;

CREATE FUNCTION public.beta_submission_prepare(_key uuid,_kind text,_resource uuid,_name text,_observations text,_size bigint,_sha text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE emp uuid:=public.my_employee(); d public.document_submissions; new_id uuid:=gen_random_uuid(); fmt jsonb; mx jsonb;
BEGIN
 IF NOT public.acts_as('empleado') OR emp IS NULL THEN RETURN public.denied(auth.uid(),'document.submit','document_submissions',NULL);END IF;
 IF public.academic_exception_active() AND (lower(_name) NOT LIKE 'ficticio-%' OR NOT EXISTS(SELECT 1 FROM public.employees WHERE id=emp AND synthetic)) THEN RETURN jsonb_build_object('ok',false,'error','Solo documentos ficticios en esta versión.');END IF;
 IF NOT public.decision_ok('m2.allowed_formats') OR NOT public.decision_ok('m2.max_file_size') THEN RETURN jsonb_build_object('ok',false,'error','Política documental no disponible.');END IF;
 fmt:=public.decision_value('m2.allowed_formats');mx:=public.decision_value('m2.max_file_size');
 IF NOT (fmt->'extensions' ? 'pdf') OR NOT (fmt->'mime_types' ? 'application/pdf') OR _size IS NULL OR _size<=0 OR _size>least(10485760,(mx->>'bytes')::bigint) OR _name IS NULL OR lower(_name) NOT LIKE '%.pdf' OR length(_name)>180 OR length(coalesce(_observations,''))>500 OR _sha IS NULL OR _sha!~'^[a-f0-9]{64}$' THEN RETURN jsonb_build_object('ok',false,'error','Archivo o tamaño no permitido.');END IF;
 IF _key IS NULL OR _kind IS NULL OR _kind NOT IN ('identificacion','contrato','eps','arl','pension','hoja_vida','desprendible','otro','carta_vacaciones','soporte_novedad') OR ((_kind IN ('carta_vacaciones','soporte_novedad')) IS DISTINCT FROM (_resource IS NOT NULL)) THEN RETURN jsonb_build_object('ok',false,'error','Tipo o trámite inválido.');END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||_key::text,0));
 SELECT * INTO d FROM public.document_submissions WHERE owner_id=auth.uid() AND request_key=_key FOR UPDATE;
 IF d.id IS NOT NULL THEN
  IF d.employee_id<>emp OR d.kind<>_kind OR d.resource_id IS DISTINCT FROM _resource OR d.original_name<>_name OR d.observations<>coalesce(_observations,'') OR d.sha256<>_sha OR d.size_bytes<>_size OR d.state='rechazado' THEN RETURN jsonb_build_object('ok',false,'error','La solicitud ya corresponde a otro archivo o fue rechazada.');END IF;
  IF d.state='fallido' THEN UPDATE public.document_submissions SET state='pendiente' WHERE id=d.id;d.state:='pendiente';END IF;
  RETURN jsonb_build_object('ok',true,'id',d.id,'path',d.storage_path,'state',d.state);
 END IF;
 IF _resource IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended('submission-resource:'||_kind||':'||_resource::text,0));END IF;
 IF _kind='carta_vacaciones' AND NOT EXISTS(SELECT 1 FROM public.vacation_requests WHERE id=_resource AND employee_id=emp AND state IN ('aprobada','disfrutada') AND letter_generated_at IS NOT NULL AND signed_version_id IS NULL) THEN RETURN jsonb_build_object('ok',false,'error','No hay una carta pendiente para esta solicitud.');END IF;
 IF _kind='soporte_novedad' AND NOT EXISTS(SELECT 1 FROM public.novelties WHERE id=_resource AND employee_id=emp AND state IN ('radicada','en_aprobacion') AND support_version_id IS NULL) THEN RETURN jsonb_build_object('ok',false,'error','No hay una novedad pendiente de soporte.');END IF;
 IF _resource IS NOT NULL AND EXISTS(SELECT 1 FROM public.document_submissions WHERE employee_id=emp AND kind=_kind AND resource_id=_resource AND state IN ('pendiente','recibido','aceptado')) THEN RETURN jsonb_build_object('ok',false,'error','Ya existe un envío para este trámite. Revisa su estado.');END IF;
 INSERT INTO public.document_submissions(id,owner_id,employee_id,request_key,kind,resource_id,original_name,observations,storage_path,size_bytes,sha256)
 VALUES(new_id,auth.uid(),emp,_key,_kind,_resource,_name,coalesce(_observations,''),'submissions/'||emp::text||'/'||new_id::text||'.pdf',_size,_sha)
 RETURNING * INTO d;
 PERFORM public.record_audit(auth.uid(),'document.submit.prepare','document_submissions',d.id,'changed');
 RETURN jsonb_build_object('ok',true,'id',d.id,'path',d.storage_path,'state',d.state);
END $$;
CREATE UNIQUE INDEX submission_one_open_per_resource ON public.document_submissions(employee_id,kind,resource_id) WHERE resource_id IS NOT NULL AND state IN ('pendiente','recibido','aceptado');

-- Only the trusted server finalizes actual successful private Storage writes.
CREATE FUNCTION public.beta_submission_finish(_id uuid,_actor uuid,_session uuid,_sha text,_success boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.document_submissions; recipient uuid; session_policy jsonb;
BEGIN
 IF _session IS NULL OR _success IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Sesión o resultado inválido.');END IF;
 session_policy:=public.decision_value('security.session_lifetime');
 IF NOT public.decision_ok('security.session_lifetime') OR NOT EXISTS(SELECT 1 FROM public.app_sessions s WHERE s.session_id=_session AND s.user_id=_actor AND s.revoked_at IS NULL AND s.started_at>=now()-make_interval(hours=>(session_policy->>'absoluteHours')::integer) AND s.last_activity_at>=now()-make_interval(mins=>(session_policy->>'inactivityMinutes')::integer)) THEN RETURN jsonb_build_object('ok',false,'error','Sesión no válida; vuelve a iniciar sesión.');END IF;
 SELECT * INTO d FROM public.document_submissions WHERE id=_id AND owner_id=_actor AND sha256=_sha FOR UPDATE;
 IF d.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id=_actor AND p.access_enabled AND NOT p.must_change_password AND p.employee_id=d.employee_id AND r.role='empleado') THEN RETURN jsonb_build_object('ok',false,'error','Envío no autorizado.');END IF;
 IF NOT (public.academic_exception_active() OR public.decision_ok('security.activation_evidence')) THEN RETURN jsonb_build_object('ok',false,'error','Acceso deshabilitado.');END IF;
 IF d.state IN ('recibido','aceptado') THEN RETURN jsonb_build_object('ok',true);END IF;
 IF d.state<>'pendiente' THEN RETURN jsonb_build_object('ok',false,'error','Estado de envío inválido.');END IF;
 UPDATE public.document_submissions SET state=CASE WHEN _success THEN 'recibido' ELSE 'fallido' END WHERE id=_id;
 IF _success THEN
  FOR recipient IN SELECT user_id FROM public.user_roles WHERE role='rrhh' LOOP PERFORM public.beta_notify(recipient,'document.submitted',_id,'document.submitted:'||_id::text);END LOOP;
 END IF;
 PERFORM public.record_audit(_actor,'document.submit.finish','document_submissions',_id,CASE WHEN _success THEN 'changed' ELSE 'failed' END);
 RETURN jsonb_build_object('ok',_success);
END $$;
CREATE FUNCTION public.beta_submission_list(_page integer,_state text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT(public.acts_as('rrhh') OR public.acts_as('empleado')) THEN RETURN public.denied(auth.uid(),'document.submit.list','document_submissions',NULL);END IF;
 IF _page IS NULL OR _state IS NULL OR _page NOT BETWEEN 1 AND 10000 OR _state NOT IN ('','pendiente','recibido','fallido','aceptado','rechazado') THEN RETURN jsonb_build_object('ok',false,'error','Filtro inválido.');END IF;
 RETURN jsonb_build_object('ok',true,'total',(SELECT count(*) FROM public.document_submissions d WHERE (public.acts_as('rrhh') OR (d.owner_id=auth.uid() AND d.employee_id=public.my_employee())) AND (_state='' OR d.state=_state)),
 'items',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x."createdAt" DESC,x.id),'[]'::jsonb) FROM (SELECT d.id,d.kind,e.display_name employee,e.code,d.resource_id "resourceId",d.original_name name,d.observations,d.state,d.created_at "createdAt",d.review_reason "reviewReason",d.version_id "versionId" FROM public.document_submissions d JOIN public.employees e ON e.id=d.employee_id WHERE (public.acts_as('rrhh') OR (d.owner_id=auth.uid() AND d.employee_id=public.my_employee())) AND (_state='' OR d.state=_state) ORDER BY d.created_at DESC,d.id LIMIT 20 OFFSET (_page-1)*20)x));
END $$;
CREATE FUNCTION public.beta_submission_download(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.document_submissions;
BEGIN
 SELECT * INTO d FROM public.document_submissions WHERE id=_id AND state IN ('recibido','aceptado','rechazado') AND (public.acts_as('rrhh') OR (public.acts_as('empleado') AND owner_id=auth.uid() AND employee_id=public.my_employee()));
 IF d.id IS NULL THEN RETURN public.denied(auth.uid(),'document.submit.download','document_submissions',_id);END IF;
 PERFORM public.record_audit(auth.uid(),'document.submit.download','document_submissions',_id,'allowed');
 RETURN jsonb_build_object('ok',true,'path',d.storage_path,'name',d.original_name);
END $$;
CREATE FUNCTION public.beta_submission_review(_id uuid,_accept boolean,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.document_submissions; cat uuid; doc uuid; ver uuid; r jsonb; purpose text:='expediente'; catalog_code text;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.submit.review','document_submissions',_id);END IF;
 IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 10 AND 500 OR _accept IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Escribe el motivo de revisión.');END IF;
 SELECT * INTO d FROM public.document_submissions WHERE id=_id FOR UPDATE;
 IF d.id IS NULL OR d.state<>'recibido' THEN RETURN jsonb_build_object('ok',false,'error','El envío no está pendiente de revisión.');END IF;
 IF _accept THEN
  IF d.kind='carta_vacaciones' THEN
   PERFORM 1 FROM public.vacation_requests WHERE id=d.resource_id AND employee_id=d.employee_id AND state IN ('aprobada','disfrutada') AND letter_generated_at IS NOT NULL AND signed_version_id IS NULL FOR UPDATE;
   IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','La solicitud ya no admite carta.');END IF;purpose:='carta_vacaciones';
  ELSIF d.kind='soporte_novedad' THEN
   PERFORM 1 FROM public.novelties WHERE id=d.resource_id AND employee_id=d.employee_id AND state IN ('radicada','en_aprobacion') AND support_version_id IS NULL FOR UPDATE;
   IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','La novedad ya no admite soporte.');END IF;purpose:='soporte_novedad';
  ELSIF d.kind='desprendible' THEN purpose:='desprendible';END IF;
  catalog_code:=CASE d.kind WHEN 'identificacion' THEN 'IDENTIFICACION' WHEN 'contrato' THEN 'CONTRATO' WHEN 'eps' THEN 'EPS' WHEN 'arl' THEN 'ARL' WHEN 'pension' THEN 'PENSION' WHEN 'hoja_vida' THEN 'HOJA_VIDA' WHEN 'desprendible' THEN 'DESPRENDIBLE' WHEN 'otro' THEN 'OTROS_DOCUMENTOS' ELSE 'SOPORTE' END;
  SELECT id INTO cat FROM public.catalogs c WHERE c.kind='expediente_type' AND c.code=catalog_code AND c.active ORDER BY effective_from DESC LIMIT 1;
  IF cat IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Tipo documental no configurado.');END IF;
  INSERT INTO public.document_records(employee_id,catalog_id,title,classification,purpose,created_by) VALUES(d.employee_id,cat,d.original_name,'restringido',purpose,auth.uid()) RETURNING id INTO doc;
  INSERT INTO public.document_versions(document_id,version,storage_path,uploaded_by,original_name,mime_type,size_bytes,sha256,upload_state,observations) VALUES(doc,1,d.storage_path,d.owner_id,d.original_name,'application/pdf',d.size_bytes,d.sha256,'cargado',nullif(d.observations,'')) RETURNING id INTO ver;
  UPDATE public.document_submissions SET version_id=ver WHERE id=_id;
  IF d.kind='carta_vacaciones' THEN
   r:=public.m3_signed(d.resource_id,ver,false);
   IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'No se pudo vincular carta' USING ERRCODE='23514';END IF;
  ELSIF d.kind='soporte_novedad' THEN
   r:=public.m4_transition(d.resource_id,'corregir','Soporte recibido y revisado por RRHH',jsonb_build_object('supportVersionId',ver));
   IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'No se pudo vincular soporte' USING ERRCODE='23514';END IF;
  END IF;
 END IF;
 UPDATE public.document_submissions SET state=CASE WHEN _accept THEN 'aceptado' ELSE 'rechazado' END,reviewed_at=now(),reviewed_by=auth.uid(),review_reason=btrim(_reason),version_id=ver WHERE id=_id;
 PERFORM public.beta_notify(d.owner_id,CASE WHEN _accept THEN 'document.accepted' ELSE 'document.rejected' END,_id,'document.review:'||_id::text);
 PERFORM public.record_audit(auth.uid(),'document.submit.review','document_submissions',_id,'changed');
 RETURN jsonb_build_object('ok',true)||CASE WHEN ver IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('versionId',ver) END;
EXCEPTION WHEN check_violation OR foreign_key_violation OR unique_violation THEN RETURN jsonb_build_object('ok',false,'error','No se aplicó la revisión. El archivo continúa pendiente; revisa el trámite.');END $$;
REVOKE ALL ON FUNCTION public.beta_submission_finish(uuid,uuid,uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_submission_finish(uuid,uuid,uuid,text,boolean) TO service_role;
REVOKE ALL ON FUNCTION public.beta_submission_prepare(uuid,text,uuid,text,text,bigint,text),public.beta_submission_list(integer,text),public.beta_submission_download(uuid),public.beta_submission_review(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_submission_prepare(uuid,text,uuid,text,text,bigint,text),public.beta_submission_list(integer,text),public.beta_submission_download(uuid),public.beta_submission_review(uuid,boolean,text) TO authenticated;
