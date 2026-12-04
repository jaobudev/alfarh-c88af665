-- DEC-01 approved records
UPDATE public.business_decisions SET status='approved',approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',
 evidence_reference='DEC-01.01 aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)',label='Campos obligatorios de la ficha',
 value='{"fields":["code","documentType","documentNumber","givenNames","familyNames","site","area","position","contractType","hireDate","status"]}'::jsonb WHERE key='m1.required_fields';
UPDATE public.business_decisions SET status='approved',approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',
 evidence_reference='DEC-01.02 aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)',
 value='{"codes":["INDEFINIDO","FIJO","OBRA_LABOR","APRENDIZAJE","PRESTACION_SERVICIOS"]}'::jsonb WHERE key='m1.contract_types';
INSERT INTO public.business_decisions(key,label,module,value,status,approved_by,approved_at,approver_label,evidence_reference) VALUES
 ('m1.identification_types','Tipos de identificación','M1','{"codes":["CC","CE","PA"]}'::jsonb,'approved','00000000-0000-0000-0000-000000000000',now(),'Jair Otero','DEC-01.03 aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)'),
 ('m1.termination_date_required','Exigencia de fecha de retiro al dar de baja','M1',NULL,'pending',NULL,NULL,NULL,NULL),
 ('m1.manager_required','Exigencia de jefe asignado en la ficha','M1',NULL,'pending',NULL,NULL,NULL,NULL)
ON CONFLICT (key) DO NOTHING;
INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label)
SELECT key,value,approved_by,evidence_reference,approver_label FROM public.business_decisions WHERE key IN ('m1.required_fields','m1.contract_types','m1.identification_types');

-- Normalized approved catalogs (non-synthetic); synthetic TEST/PRUEBA rows remain QA-only
INSERT INTO public.catalogs(kind,code,label,synthetic) VALUES
 ('contract','INDEFINIDO','Término indefinido',false),('contract','FIJO','Término fijo',false),('contract','OBRA_LABOR','Obra o labor',false),
 ('contract','APRENDIZAJE','Aprendizaje',false),('contract','PRESTACION_SERVICIOS','Prestación de servicios',false),
 ('document_type','CC','Cédula de ciudadanía',false),('document_type','CE','Cédula de extranjería',false),('document_type','PA','Pasaporte',false)
ON CONFLICT (kind,code) DO NOTHING;

-- Employee master: names, mandatory contract FK
ALTER TABLE public.employees ADD COLUMN given_names text, ADD COLUMN family_names text, ADD COLUMN contract_type_id uuid REFERENCES public.catalogs(id), ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
UPDATE public.employees SET given_names='Empleado', family_names=regexp_replace(display_name,'^Empleado\s+',''),
 contract_type_id=(SELECT id FROM public.catalogs WHERE kind='contract' AND code='TEST') WHERE synthetic;
UPDATE public.employees SET given_names=coalesce(given_names,display_name), family_names=coalesce(family_names,'-'),
 contract_type_id=coalesce(contract_type_id,(SELECT id FROM public.catalogs WHERE kind='contract' AND code='TEST'));
ALTER TABLE public.employees ALTER COLUMN given_names SET NOT NULL, ALTER COLUMN family_names SET NOT NULL, ALTER COLUMN contract_type_id SET NOT NULL;
ALTER TABLE public.employees ADD CONSTRAINT employees_names_len CHECK (length(trim(given_names)) BETWEEN 1 AND 80 AND length(trim(family_names)) BETWEEN 1 AND 80),
 ADD CONSTRAINT employees_document_type_allowed CHECK (document_type IN ('CC','CE','PA') OR (synthetic AND document_type='PRUEBA'));
-- Termination-date requirement is pending (m1.termination_date_required): relax structural assumption
ALTER TABLE public.employees DROP CONSTRAINT employees_check1;
ALTER TABLE public.employees ADD CONSTRAINT employees_active_no_termination CHECK (status='retirado' OR termination_date IS NULL);
CREATE INDEX IF NOT EXISTS employees_filters_idx ON public.employees(site_id,area_id,status,contract_type_id);
CREATE INDEX IF NOT EXISTS employees_contract_idx ON public.employees(contract_type_id);

-- Catalog integrity: real employees only use approved catalogs
CREATE OR REPLACE FUNCTION public.m1_employee_integrity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.catalogs c WHERE c.id=NEW.contract_type_id AND c.kind='contract' AND (NEW.synthetic OR NOT c.synthetic)) THEN RAISE EXCEPTION 'contract_type' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.positions p WHERE p.id=NEW.position_id AND p.area_id=NEW.area_id) THEN RAISE EXCEPTION 'position_area' USING ERRCODE='23514'; END IF;
 NEW.display_name:=trim(NEW.given_names)||' '||trim(NEW.family_names); NEW.updated_at:=now(); RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS employees_integrity ON public.employees;
CREATE TRIGGER employees_integrity BEFORE INSERT OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.m1_employee_integrity();

-- History: single trigger, explicit actor, non-sensitive values, append-only
DROP TRIGGER IF EXISTS employee_history ON public.employees;
CREATE OR REPLACE FUNCTION public.record_employee_movement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f text; actor uuid:=coalesce(auth.uid(),nullif(current_setting('alfarh.actor',true),'')::uuid); pv text; nv text;
BEGIN
 FOREACH f IN ARRAY ARRAY['given_names','family_names','site_id','area_id','position_id','contract_type_id','status','hire_date','termination_date','document_type','document_number'] LOOP
  IF to_jsonb(OLD)->>f IS DISTINCT FROM to_jsonb(NEW)->>f THEN
   IF f='document_number' THEN pv:='[protegido]'; nv:='[protegido]'; ELSE pv:=to_jsonb(OLD)->>f; nv:=to_jsonb(NEW)->>f; END IF;
   INSERT INTO public.employee_movements(employee_id,field,previous_value,next_value,actor_id,effective_on) VALUES(NEW.id,f,pv,nv,actor,CURRENT_DATE);
  END IF;
 END LOOP;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(actor,'employee.update','employees',NEW.id,'changed');
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.m1_guard_history() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' AND current_setting('alfarh.qa_cleanup',true)='on' THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'append_only' USING ERRCODE='42501';
END $$;
DROP TRIGGER IF EXISTS employee_movements_append_only ON public.employee_movements;
CREATE TRIGGER employee_movements_append_only BEFORE UPDATE OR DELETE ON public.employee_movements FOR EACH ROW EXECUTE FUNCTION public.m1_guard_history();
CREATE OR REPLACE FUNCTION public.m1_guard_employee_delete() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_setting('alfarh.qa_cleanup',true)='on' AND OLD.synthetic AND OLD.code LIKE 'QA-%' THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'logical_delete_only' USING ERRCODE='42501';
END $$;
DROP TRIGGER IF EXISTS employees_no_delete ON public.employees;
CREATE TRIGGER employees_no_delete BEFORE DELETE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.m1_guard_employee_delete();

-- Validation
DROP FUNCTION IF EXISTS public.m1_validate_employee(jsonb);
CREATE FUNCTION public.m1_validate_employee(_d jsonb) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE hire date; term date; st text:=coalesce(_d->>'status','');
BEGIN
 IF coalesce(trim(_d->>'code'),'') !~ '^[A-Za-z0-9-]{1,20}$' THEN RETURN 'code'; END IF;
 IF coalesce(_d->>'documentType','') NOT IN (SELECT code FROM public.catalogs WHERE kind='document_type' AND NOT synthetic) THEN RETURN 'documentType'; END IF;
 IF coalesce(_d->>'documentNumber','') !~ '^[A-Za-z0-9]{4,20}$' THEN RETURN 'documentNumber'; END IF;
 IF length(trim(coalesce(_d->>'givenNames',''))) NOT BETWEEN 1 AND 80 THEN RETURN 'givenNames'; END IF;
 IF length(trim(coalesce(_d->>'familyNames',''))) NOT BETWEEN 1 AND 80 THEN RETURN 'familyNames'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.sites WHERE code=_d->>'siteCode') THEN RETURN 'siteCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.areas WHERE code=_d->>'areaCode') THEN RETURN 'areaCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.positions p JOIN public.areas a ON a.id=p.area_id WHERE p.code=_d->>'positionCode' AND a.code=_d->>'areaCode') THEN RETURN 'positionCode'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.catalogs WHERE kind='contract' AND NOT synthetic AND code=_d->>'contractType') THEN RETURN 'contractType'; END IF;
 IF st NOT IN ('activo','retirado') THEN RETURN 'status'; END IF;
 BEGIN hire:=NULLIF(_d->>'hireDate','')::date; term:=NULLIF(_d->>'terminationDate','')::date; EXCEPTION WHEN others THEN RETURN 'dates'; END;
 IF hire IS NULL OR hire>CURRENT_DATE OR (term IS NOT NULL AND term<hire) THEN RETURN 'dates'; END IF;
 IF st='activo' AND term IS NOT NULL THEN RETURN 'dates'; END IF;
 RETURN NULL;
END $$;

-- Core write (internal; service-only)
CREATE OR REPLACE FUNCTION public.m1_apply_employee(_actor uuid,_id uuid,_d jsonb,_synthetic boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE err text; rid uuid; s uuid; a uuid; p uuid; c uuid; term date;
BEGIN
 PERFORM set_config('alfarh.actor',coalesce(_actor::text,''),true);
 err:=public.m1_validate_employee(_d);
 IF err IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error',err); END IF;
 IF _id IS NOT NULL THEN PERFORM 1 FROM public.employees WHERE id=_id FOR UPDATE; IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF; END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE code=trim(_d->>'code') AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_code'); END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE document_type=_d->>'documentType' AND document_number=_d->>'documentNumber' AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document'); END IF;
 SELECT id INTO s FROM public.sites WHERE code=_d->>'siteCode';
 SELECT a2.id,p2.id INTO a,p FROM public.areas a2 JOIN public.positions p2 ON p2.area_id=a2.id WHERE a2.code=_d->>'areaCode' AND p2.code=_d->>'positionCode';
 SELECT id INTO c FROM public.catalogs WHERE kind='contract' AND NOT synthetic AND code=_d->>'contractType';
 term:=NULLIF(_d->>'terminationDate','')::date;
 BEGIN
 IF _id IS NULL THEN
  INSERT INTO public.employees(code,document_type,document_number,display_name,given_names,family_names,site_id,area_id,position_id,contract_type_id,hire_date,termination_date,status,synthetic)
  VALUES(trim(_d->>'code'),_d->>'documentType',_d->>'documentNumber','-',trim(_d->>'givenNames'),trim(_d->>'familyNames'),s,a,p,c,(_d->>'hireDate')::date,term,_d->>'status',_synthetic) RETURNING id INTO rid;
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,'employee.create','employees',rid,'changed');
 ELSE
  UPDATE public.employees SET code=trim(_d->>'code'),document_type=_d->>'documentType',document_number=_d->>'documentNumber',given_names=trim(_d->>'givenNames'),family_names=trim(_d->>'familyNames'),
   site_id=s,area_id=a,position_id=p,contract_type_id=c,hire_date=(_d->>'hireDate')::date,termination_date=term,status=_d->>'status' WHERE id=_id RETURNING id INTO rid;
 END IF;
 EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document');
 END;
 RETURN jsonb_build_object('ok',true,'id',rid);
END $$;

CREATE OR REPLACE FUNCTION public.m1_can_write() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.access_ready() AND public.has_role(auth.uid(),'rrhh') $$;

DROP FUNCTION IF EXISTS public.m1_upsert_employee(uuid,jsonb);
CREATE FUNCTION public.m1_upsert_employee(_id uuid,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m1_can_write() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.write','employees',_id,'denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 RETURN public.m1_apply_employee(auth.uid(),_id,_d,false);
END $$;

-- Logical deletion (baja)
CREATE OR REPLACE FUNCTION public.m1_retire_core(_actor uuid,_id uuid,_termination date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.employees;
BEGIN
 PERFORM set_config('alfarh.actor',coalesce(_actor::text,''),true);
 SELECT * INTO e FROM public.employees WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF;
 IF e.status='retirado' THEN RETURN jsonb_build_object('ok',false,'error','already_retired'); END IF;
 IF _termination IS NOT NULL AND (_termination<e.hire_date OR _termination>CURRENT_DATE+366) THEN RETURN jsonb_build_object('ok',false,'error','dates'); END IF;
 UPDATE public.employees SET status='retirado',termination_date=_termination WHERE id=_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,'employee.retire','employees',_id,'changed');
 RETURN jsonb_build_object('ok',true,'id',_id);
END $$;
CREATE OR REPLACE FUNCTION public.m1_retire_employee(_id uuid,_termination date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m1_can_write() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.retire','employees',_id,'denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 RETURN public.m1_retire_core(auth.uid(),_id,_termination);
END $$;

-- Import core: preview (dry run) or commit; in-batch and existing duplicates; idempotent; serialized per key
CREATE OR REPLACE FUNCTION public.m1_import_core(_actor uuid,_key text,_rows jsonb,_commit boolean,_synthetic boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior public.import_batches; r jsonb; i int:=0; err text; res jsonb; results jsonb:='[]'::jsonb; ok int:=0; bad int:=0; codes text[]:='{}'; docs text[]:='{}'; dk text;
BEGIN
 IF _key !~ '^[A-Za-z0-9_-]{8,80}$' OR jsonb_typeof(_rows)<>'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('ok',false,'error','invalid_batch'); END IF;
 IF _commit THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('m1_import:'||_key,0));
  SELECT * INTO prior FROM public.import_batches WHERE idempotency_key=_key;
  IF FOUND THEN RETURN jsonb_build_object('ok',true,'replayed',true,'accepted',prior.accepted,'rejected',prior.rejected,'rows','[]'::jsonb); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('m1_employee_writes',0));
 END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
  i:=i+1; err:=NULL;
  IF jsonb_typeof(r)<>'object' THEN err:='invalid'; ELSE
   err:=public.m1_validate_employee(r);
   dk:=(r->>'documentType')||':'||(r->>'documentNumber');
   IF err IS NULL AND trim(r->>'code')=ANY(codes) THEN err:='batch_duplicate_code'; END IF;
   IF err IS NULL AND dk=ANY(docs) THEN err:='batch_duplicate_document'; END IF;
   IF err IS NULL AND EXISTS(SELECT 1 FROM public.employees WHERE code=trim(r->>'code')) THEN err:='duplicate_code'; END IF;
   IF err IS NULL AND EXISTS(SELECT 1 FROM public.employees WHERE document_type=r->>'documentType' AND document_number=r->>'documentNumber') THEN err:='duplicate_document'; END IF;
   IF err IS NULL THEN codes:=codes||trim(r->>'code'); docs:=docs||dk; END IF;
   IF err IS NULL AND _commit THEN
    res:=public.m1_apply_employee(_actor,NULL,r,_synthetic);
    IF NOT (res->>'ok')::boolean THEN err:=res->>'error'; END IF;
   END IF;
  END IF;
  IF err IS NULL THEN ok:=ok+1; ELSE bad:=bad+1; END IF;
  results:=results||jsonb_build_object('row',i,'ok',err IS NULL,'error',err,'code',left(coalesce(r->>'code',''),20));
 END LOOP;
 IF _commit THEN
  INSERT INTO public.import_batches(actor_id,idempotency_key,accepted,rejected) VALUES(_actor,_key,ok,bad);
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(_actor,'employee.import','import_batches','changed');
 END IF;
 RETURN jsonb_build_object('ok',true,'replayed',false,'preview',NOT _commit,'accepted',ok,'rejected',bad,'rows',results);
END $$;
DROP FUNCTION IF EXISTS public.m1_import_batch(text,jsonb);
CREATE FUNCTION public.m1_import_batch(_idempotency_key text,_rows jsonb,_commit boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m1_can_write() THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employee.import','import_batches','denied');
  RETURN jsonb_build_object('ok',false,'error','denied');
 END IF;
 RETURN public.m1_import_core(auth.uid(),_idempotency_key,_rows,_commit,false);
END $$;

-- Masking by role
CREATE OR REPLACE FUNCTION public.m1_mask_document(_employee_id uuid,_number text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN public.has_role(auth.uid(),'rrhh') OR EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND employee_id=_employee_id) THEN _number
  ELSE repeat('•',greatest(length(_number)-4,0))||right(_number,4) END $$;

-- Paginated filtered search
CREATE OR REPLACE FUNCTION public.m1_search_employees(_search text,_site text,_area text,_status text,_contract text,_page int,_page_size int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; q text;
BEGIN
 IF NOT public.access_ready() OR NOT (public.has_role(auth.uid(),'rrhh') OR public.has_role(auth.uid(),'jefe') OR public.has_role(auth.uid(),'empleado')) THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employees.list','employees','denied');
  RETURN jsonb_build_object('denied',true,'rows','[]'::jsonb,'total',0);
 END IF;
 IF _page<1 OR _page_size NOT IN(10,25,50,100) OR length(coalesce(_search,''))>160 OR coalesce(_status,'') NOT IN ('','activo','retirado') THEN RAISE EXCEPTION 'invalid_filters'; END IF;
 q:='%'||replace(replace(replace(coalesce(_search,''),'\','\\'),'%','\%'),'_','\_')||'%';
 WITH base AS (
  SELECT e.*,s.code site_code,s.name site,a.code area_code,a.name area,p.name position,c.code contract_code,c.label contract FROM public.employees e
  JOIN public.sites s ON s.id=e.site_id JOIN public.areas a ON a.id=e.area_id JOIN public.positions p ON p.id=e.position_id JOIN public.catalogs c ON c.id=e.contract_type_id
  WHERE public.can_read_employee(e.id) AND (e.display_name ILIKE q OR e.code ILIKE q OR e.document_number ILIKE q)
   AND (coalesce(_site,'')='' OR s.code=_site) AND (coalesce(_area,'')='' OR a.code=_area) AND (coalesce(_status,'')='' OR e.status=_status) AND (coalesce(_contract,'')='' OR c.code=_contract))
 SELECT jsonb_build_object('denied',false,'total',(SELECT count(*) FROM base),'rows',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'code',code,'display_name',display_name,'document_type',document_type,
   'document_number',public.m1_mask_document(id,document_number),'status',status,'hire_date',hire_date,'termination_date',termination_date,'site',site,'area',area,'position',position,'contract',contract,'synthetic',synthetic) ORDER BY code)
   FROM (SELECT * FROM base ORDER BY code LIMIT _page_size OFFSET (_page-1)*_page_size) t),'[]'::jsonb)) INTO result;
 INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employees.list','employees','allowed');
 RETURN result;
END $$;

-- Detail with masking and projected history
CREATE OR REPLACE FUNCTION public.employee_card(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.can_read_employee(_id) THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.read','employees',_id,'denied');
  RETURN jsonb_build_object('denied',true);
 END IF;
 SELECT jsonb_build_object('denied',false,'canWrite',public.m1_can_write(),'employee',jsonb_build_object('id',e.id,'code',e.code,'display_name',e.display_name,'given_names',e.given_names,'family_names',e.family_names,
   'document_type',e.document_type,'document_number',public.m1_mask_document(e.id,e.document_number),'status',e.status,'hire_date',e.hire_date,'termination_date',e.termination_date,
   'site_code',s.code,'site',s.name,'area_code',a.code,'area',a.name,'position_code',p.code,'position',p.name,'contract_code',c.code,'contract',c.label,'synthetic',e.synthetic),
  'history',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'field',m.field,'previous_value',m.previous_value,'next_value',m.next_value,'actor',coalesce(pr.display_name,'Sistema'),'recorded_at',m.recorded_at) ORDER BY m.recorded_at DESC)
   FROM public.employee_movements m LEFT JOIN public.profiles pr ON pr.id=m.actor_id WHERE m.employee_id=e.id),'[]'::jsonb)) INTO result
 FROM public.employees e JOIN public.sites s ON s.id=e.site_id JOIN public.areas a ON a.id=e.area_id JOIN public.positions p ON p.id=e.position_id JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(auth.uid(),'employee.read','employees',_id,'allowed');
 RETURN COALESCE(result,jsonb_build_object('denied',true));
END $$;

-- Aggregates for Dirección / RRHH (no individual data)
CREATE OR REPLACE FUNCTION public.m1_aggregates() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.access_ready() OR NOT (public.has_role(auth.uid(),'direccion') OR public.has_role(auth.uid(),'rrhh')) THEN
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employees.aggregate','employees','denied');
  RETURN jsonb_build_object('denied',true);
 END IF;
 INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(auth.uid(),'employees.aggregate','employees','allowed');
 RETURN jsonb_build_object('denied',false,'rows',COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT s.name site,e.status,c.label contract,count(*)::int total FROM public.employees e JOIN public.sites s ON s.id=e.site_id JOIN public.catalogs c ON c.id=e.contract_type_id GROUP BY 1,2,3 ORDER BY 1,2,3) t),'[]'::jsonb));
END $$;

-- Filter catalogs
CREATE OR REPLACE FUNCTION public.m1_catalogs() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.access_ready() THEN RETURN jsonb_build_object('denied',true); END IF;
 RETURN jsonb_build_object('denied',false,
  'sites',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',name) ORDER BY name) FROM public.sites),
  'areas',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',name) ORDER BY name) FROM public.areas),
  'positions',(SELECT jsonb_agg(jsonb_build_object('code',p.code,'label',p.name,'area',a.code) ORDER BY p.name) FROM public.positions p JOIN public.areas a ON a.id=p.area_id),
  'contracts',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic),
  'documentTypes',(SELECT jsonb_agg(jsonb_build_object('code',code,'label',label) ORDER BY code) FROM public.catalogs WHERE kind='document_type' AND NOT synthetic));
END $$;

-- QA cleanup (service only): removes only QA- synthetic rows and their batches
CREATE OR REPLACE FUNCTION public.m1_qa_cleanup(_prefix text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n int;
BEGIN
 IF _prefix !~ '^QA-[A-Za-z0-9]{2,20}$' THEN RAISE EXCEPTION 'invalid_prefix'; END IF;
 PERFORM set_config('alfarh.qa_cleanup','on',true);
 DELETE FROM public.employee_movements WHERE employee_id IN (SELECT id FROM public.employees WHERE synthetic AND code LIKE _prefix||'%');
 DELETE FROM public.employees WHERE synthetic AND code LIKE _prefix||'%';
 GET DIAGNOSTICS n=ROW_COUNT;
 DELETE FROM public.import_batches WHERE idempotency_key LIKE replace(_prefix,'-','_')||'%';
 RETURN jsonb_build_object('deleted',n);
END $$;

-- Privileges
DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['public.m1_employee_integrity()','public.m1_guard_history()','public.m1_guard_employee_delete()','public.m1_validate_employee(jsonb)','public.m1_apply_employee(uuid,uuid,jsonb,boolean)','public.m1_can_write()','public.m1_upsert_employee(uuid,jsonb)','public.m1_retire_core(uuid,uuid,date)','public.m1_retire_employee(uuid,date)','public.m1_import_core(uuid,text,jsonb,boolean,boolean)','public.m1_import_batch(text,jsonb,boolean)','public.m1_mask_document(uuid,text)','public.m1_search_employees(text,text,text,text,text,int,int)','public.employee_card(uuid)','public.m1_aggregates()','public.m1_catalogs()','public.m1_qa_cleanup(text)','public.record_employee_movement()'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION '||f||' FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION '||f||' TO service_role';
 END LOOP;
 FOREACH f IN ARRAY ARRAY['public.m1_upsert_employee(uuid,jsonb)','public.m1_retire_employee(uuid,date)','public.m1_import_batch(text,jsonb,boolean)','public.m1_search_employees(text,text,text,text,text,int,int)','public.employee_card(uuid)','public.m1_aggregates()','public.m1_catalogs()'] LOOP
  EXECUTE 'GRANT EXECUTE ON FUNCTION '||f||' TO authenticated';
 END LOOP;
END $$;