CREATE OR REPLACE FUNCTION public.m2_document_types() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.types','catalogs',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'code',code,'label',label,'synthetic',synthetic) ORDER BY label) FROM public.catalogs WHERE kind='expediente_type'),'[]')); END $$;
CREATE OR REPLACE FUNCTION public.m2_save_document_type(_code text,_label text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.type_write','catalogs',NULL); END IF;
 IF _code !~ '^[A-Z0-9_-]{2,30}$' OR length(trim(_label))<3 THEN RETURN jsonb_build_object('ok',false,'error','Código o nombre inválido.'); END IF;
 INSERT INTO public.catalogs(kind,code,label) VALUES('expediente_type',_code,trim(_label)) ON CONFLICT (kind,code) DO UPDATE SET label=EXCLUDED.label RETURNING id INTO cid;
 PERFORM public.record_audit(auth.uid(),'document.type_write','catalogs',cid,'changed');
 RETURN jsonb_build_object('ok',true,'id',cid); END $$;
CREATE OR REPLACE FUNCTION public.m2_prepare_version(_employee uuid,_document uuid,_catalog uuid,_title text,_classification text,_purpose text,_name text,_mime text,_size bigint,_expires date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE fmt jsonb; mx jsonb; doc uuid:=_document; ver integer; vid uuid; path text; ext text:=lower(substring(_name from '\.([A-Za-z0-9]+)$'));
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.upload','document_versions',_document); END IF;
 IF NOT public.decision_ok('m2.allowed_formats') THEN RETURN public.blocked('m2.allowed_formats'); END IF;
 IF NOT public.decision_ok('m2.max_file_size') THEN RETURN public.blocked('m2.max_file_size'); END IF;
 fmt:=public.decision_value('m2.allowed_formats'); mx:=public.decision_value('m2.max_file_size');
 IF ext IS NULL OR ext IN ('exe','bat','cmd','com','msi','sh','js','vbs','ps1','jar','scr','dll','html','htm','svg') THEN RETURN jsonb_build_object('ok',false,'error','Extensión no permitida o ejecutable.'); END IF;
 IF NOT (fmt->'extensions') ? ext OR NOT (fmt->'mime_types') ? _mime THEN RETURN jsonb_build_object('ok',false,'error','Formato no autorizado por la política aprobada.'); END IF;
 IF _size<=0 OR _size>(mx->>'bytes')::bigint THEN RETURN jsonb_build_object('ok',false,'error','Tamaño fuera del límite aprobado.'); END IF;
 IF _expires IS NOT NULL AND _expires<CURRENT_DATE THEN RETURN jsonb_build_object('ok',false,'error','La fecha de vencimiento no puede estar en el pasado.'); END IF;
 IF doc IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) OR NOT EXISTS(SELECT 1 FROM public.catalogs WHERE id=_catalog AND kind='expediente_type') THEN RETURN jsonb_build_object('ok',false,'error','Empleado o tipo documental inválido.'); END IF;
  INSERT INTO public.document_records(employee_id,catalog_id,title,classification,purpose,created_by) VALUES(_employee,_catalog,left(_title,160),_classification,_purpose,auth.uid()) RETURNING id INTO doc;
 ELSIF NOT EXISTS(SELECT 1 FROM public.document_records WHERE id=doc AND state='vigente' AND employee_id=_employee) THEN RETURN jsonb_build_object('ok',false,'error','Documento inexistente o retirado.');
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext(doc::text));
 SELECT COALESCE(max(version),0)+1 INTO ver FROM public.document_versions WHERE document_id=doc;
 vid:=gen_random_uuid(); path:=_employee::text||'/'||doc::text||'/'||vid::text||'.'||ext;
 INSERT INTO public.document_versions(id,document_id,version,storage_path,expires_on,uploaded_by,original_name,mime_type,size_bytes) VALUES(vid,doc,ver,path,_expires,auth.uid(),left(_name,200),_mime,_size);
 PERFORM public.record_audit(auth.uid(),'document.prepare','document_versions',vid,'changed');
 RETURN jsonb_build_object('ok',true,'versionId',vid,'path',path,'version',ver);
END $$;
REVOKE ALL ON FUNCTION public.m2_document_types() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.m2_document_types() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.m2_save_document_type(text,text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.m2_save_document_type(text,text) TO authenticated, service_role;