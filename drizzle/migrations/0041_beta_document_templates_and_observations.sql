-- Prepared in GitHub; apply only after review against Cloud schema.
CREATE TABLE public.document_template_versions (
 kind text NOT NULL CHECK(kind IN ('certificate','certificate_salary','vacation_letter','digital_card','termination_letter','exit_exam_letter')),
 revision integer NOT NULL CHECK(revision>0),
 title text NOT NULL CHECK(length(title) BETWEEN 3 AND 100),
 body text NOT NULL CHECK(length(body) BETWEEN 20 AND 6000),
 signatory text NOT NULL CHECK(length(signatory) BETWEEN 3 AND 160),
 created_by uuid NOT NULL REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(kind,revision)
);
REVOKE ALL ON public.document_template_versions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.document_template_versions TO service_role;
ALTER TABLE public.document_template_versions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER document_template_versions_immutable BEFORE UPDATE OR DELETE ON public.document_template_versions FOR EACH ROW EXECUTE FUNCTION public.append_only();
ALTER TABLE public.document_versions ADD COLUMN observations text CHECK(observations IS NULL OR length(observations)<=500);
INSERT INTO public.catalogs(kind,code,label,synthetic,active)
VALUES ('expediente_type','HOJA_VIDA','Hoja de vida',false,true),('expediente_type','OTROS_DOCUMENTOS','Otros documentos',false,true)
ON CONFLICT DO NOTHING;

CREATE FUNCTION public.beta_template_list() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'template.list','document_template_versions',NULL);END IF;
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('kind',kind,'revision',revision,'title',title,'body',body,'signatory',signatory,'createdAt',created_at) ORDER BY kind,revision DESC) FROM public.document_template_versions),'[]'::jsonb));
END $$;
CREATE FUNCTION public.beta_template_save(_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE k text:=_d->>'kind'; v integer; allowed text[]:=ARRAY['empresa','nit','direccion','ciudad','nombre','documento','tipo_documento','cargo','fecha_ingreso','fecha_retiro','contrato','estado','fecha_expedicion']; token text;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'template.save','document_template_versions',NULL);END IF;
 IF k IS NULL OR k NOT IN ('certificate','certificate_salary','vacation_letter','digital_card','termination_letter','exit_exam_letter') THEN RETURN jsonb_build_object('ok',false,'error','Tipo no permitido.');END IF;
 IF k='certificate_salary' THEN allowed:=allowed||ARRAY['salario','moneda','tipo_remuneracion'];ELSIF k='vacation_letter' THEN allowed:=allowed||ARRAY['desde','hasta','dias','aprobada'];END IF;
 IF coalesce(length(btrim(_d->>'title')),0) NOT BETWEEN 3 AND 100 OR coalesce(length(btrim(_d->>'body')),0) NOT BETWEEN 20 AND 6000 OR coalesce(length(btrim(_d->>'signatory')),0) NOT BETWEEN 3 AND 160 THEN RETURN jsonb_build_object('ok',false,'error','Revisa los campos de la plantilla.');END IF;
 FOR token IN SELECT m[1] FROM regexp_matches(_d->>'body','\{([^{}]+)\}','g') m LOOP
  IF NOT token=ANY(allowed) THEN RETURN jsonb_build_object('ok',false,'error','La plantilla contiene una variable no permitida.');END IF;
 END LOOP;
 PERFORM pg_advisory_xact_lock(hashtext('beta-template:'||k));
 SELECT coalesce(max(revision),0) INTO v FROM public.document_template_versions WHERE kind=k;
 IF (_d->>'revision')::integer IS DISTINCT FROM v THEN RETURN jsonb_build_object('ok',false,'error','La plantilla cambió; actualiza antes de guardar.');END IF;
 INSERT INTO public.document_template_versions(kind,revision,title,body,signatory,created_by) VALUES(k,v+1,btrim(_d->>'title'),btrim(_d->>'body'),btrim(_d->>'signatory'),auth.uid());
 PERFORM public.record_audit(auth.uid(),'template.save','document_template_versions',NULL,'changed');
 RETURN jsonb_build_object('ok',true,'revision',v+1);
END $$;
CREATE FUNCTION public.beta_document_data(_kind text,_resource uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb;t public.document_template_versions;company jsonb;contract_code text;employee_state text;
BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'document.generate','employees',_resource);END IF;
 IF _kind='vacation_letter' THEN r:=public.m3_letter_data(_resource);
 ELSIF _kind='certificate_salary' THEN r:=public.m2_salary_certificate_data(_resource);
 ELSIF _kind='certificate' THEN r:=public.m2_certificate_data(_resource);
 ELSIF _kind IN ('digital_card','termination_letter','exit_exam_letter') THEN
  IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.generate','employees',_resource);END IF;
  SELECT e.status,c.code INTO employee_state,contract_code FROM public.employees e JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_resource;
  IF _kind='digital_card' AND employee_state IS DISTINCT FROM 'activo' THEN RETURN jsonb_build_object('ok',false,'error','El carnet requiere vinculación activa.');END IF;
  IF _kind IN ('termination_letter','exit_exam_letter') AND (employee_state IS DISTINCT FROM 'retirado' OR contract_code NOT IN ('INDEFINIDO','FIJO','OBRA_LABOR')) THEN RETURN jsonb_build_object('ok',false,'error','Este documento requiere una ficha retirada con contrato laboral.');END IF;
  r:=public.m2_certificate_data(_resource);
 ELSE RETURN jsonb_build_object('ok',false,'error','Tipo documental desconocido.');END IF;
 IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r;END IF;
 SELECT * INTO t FROM public.document_template_versions WHERE kind=_kind ORDER BY revision DESC LIMIT 1;
 IF _kind IN ('digital_card','termination_letter','exit_exam_letter') AND t.revision IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Solicita a TI configurar la plantilla antes de generar el documento.');END IF;
 -- Preserve contract-specific certificate wording for service and apprenticeship links.
 IF _kind IN ('certificate','certificate_salary') THEN SELECT c.code INTO contract_code FROM public.employees e JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_resource;END IF;
 IF t.revision IS NOT NULL AND NOT (_kind IN ('certificate','certificate_salary') AND coalesce(contract_code,'') IN ('PRESTACION_SERVICIOS','APRENDIZAJE')) THEN
  r:=jsonb_set(r,'{template}',jsonb_build_object('title',t.title,'body',t.body,'signatory',t.signatory));
 END IF;
 SELECT jsonb_build_object('empresa',legal_name,'nit',nit,'direccion',address,'ciudad',city) INTO company FROM public.company_settings WHERE id;
 r:=jsonb_set(r,'{data}',(r->'data')||coalesce(company,'{}'::jsonb));
 PERFORM public.record_audit(auth.uid(),'document.generate.'||_kind,'document_templates',_resource,'allowed');
 RETURN r;
END $$;
CREATE FUNCTION public.beta_prepare_version(_employee uuid,_document uuid,_catalog uuid,_title text,_classification text,_purpose text,_name text,_mime text,_size bigint,_expires date,_observations text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.upload','document_versions',_document);END IF;
 IF length(_observations)>500 THEN RETURN jsonb_build_object('ok',false,'error','Observaciones demasiado extensas.');END IF;
 r:=public.m2_prepare_version(_employee,_document,_catalog,_title,_classification,_purpose,_name,_mime,_size,_expires);
 IF coalesce((r->>'ok')::boolean,false) THEN UPDATE public.document_versions SET observations=nullif(btrim(_observations),'') WHERE id=(r->>'versionId')::uuid AND uploaded_by=auth.uid();END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.m2_list_documents(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.can_read_employee(_employee) OR public.acts_as('direccion') THEN RETURN public.denied(auth.uid(),'document.list','document_records',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'document.list','document_records',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'type',c.label,'classification',d.classification,'purpose',d.purpose,'state',d.state,
   'versions',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',v.id,'version',v.version,'expiresOn',v.expires_on,'name',v.original_name,'size',v.size_bytes,'createdAt',v.created_at,'observations',CASE WHEN public.acts_as('rrhh') THEN v.observations ELSE NULL END) ORDER BY v.version DESC),'[]') FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado')) ORDER BY d.created_at DESC)
  FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id WHERE d.employee_id=_employee AND public.m2_can_read_doc(d.id)),'[]'));
END $function$;
REVOKE ALL ON FUNCTION public.beta_template_list(),public.beta_template_save(jsonb),public.beta_document_data(text,uuid),public.beta_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.beta_template_list(),public.beta_template_save(jsonb),public.beta_document_data(text,uuid),public.beta_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date,text) TO authenticated;
