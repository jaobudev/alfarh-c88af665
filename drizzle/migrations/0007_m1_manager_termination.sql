UPDATE public.business_decisions SET status='approved',approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',
 evidence_reference='DEC-01.04 aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)',label='Jefe inmediato obligatorio',
 value='{"required":true,"exceptions":"positions.top_hierarchy (listado pendiente m1.top_hierarchy_positions)"}'::jsonb WHERE key='m1.manager_required';
UPDATE public.business_decisions SET status='approved',approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',
 evidence_reference='DEC-01.05 aprobada individualmente por Jair Otero el 2026-12-04 (registro de conversación del proyecto)',label='Fecha de retiro',
 value='{"retirado":"required","activo":"null"}'::jsonb WHERE key='m1.termination_date_required';
INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label)
SELECT key,value,approved_by,evidence_reference,approver_label FROM public.business_decisions WHERE key IN ('m1.manager_required','m1.termination_date_required');
INSERT INTO public.business_decisions(key,label,module,value,status) VALUES ('m1.top_hierarchy_positions','Cargos de máxima jerarquía (exentos de jefe)','M1',NULL,'pending') ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.positions ADD COLUMN top_hierarchy boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.positions.top_hierarchy IS 'Explicit configuration; only set after m1.top_hierarchy_positions is approved';
ALTER TABLE public.employees ADD COLUMN manager_employee_id uuid REFERENCES public.employees(id), ADD COLUMN qa_hierarchy_root boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.employees.qa_hierarchy_root IS 'QA-only root of the synthetic hierarchy; never a business policy';
ALTER TABLE public.employees ADD CONSTRAINT employees_qa_root_synthetic CHECK (NOT qa_hierarchy_root OR synthetic),
 ADD CONSTRAINT employees_not_self_manager CHECK (manager_employee_id IS DISTINCT FROM id);
CREATE INDEX employees_manager_idx ON public.employees(manager_employee_id);

-- QA structure for synthetic seed: per site, lowest-code active employee is root; others report to it
ALTER TABLE public.employees DISABLE TRIGGER employees_movement;
UPDATE public.employees e SET qa_hierarchy_root=true WHERE e.synthetic AND e.code=(SELECT min(x.code) FROM public.employees x WHERE x.site_id=e.site_id AND x.status='activo' AND x.synthetic);
UPDATE public.employees e SET manager_employee_id=r.id FROM public.employees r WHERE e.synthetic AND NOT e.qa_hierarchy_root AND r.qa_hierarchy_root AND r.site_id=e.site_id;
ALTER TABLE public.employees ENABLE TRIGGER employees_movement;

-- DEC-01.05 in SQL
ALTER TABLE public.employees DROP CONSTRAINT employees_active_no_termination;
ALTER TABLE public.employees ADD CONSTRAINT employees_termination_by_status CHECK ((status='activo' AND termination_date IS NULL) OR (status='retirado' AND termination_date IS NOT NULL));

CREATE OR REPLACE FUNCTION public.m1_employee_integrity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE cur uuid; depth int:=0; top boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.catalogs c WHERE c.id=NEW.contract_type_id AND c.kind='contract' AND (NEW.synthetic OR NOT c.synthetic)) THEN RAISE EXCEPTION 'contract_type' USING ERRCODE='23514'; END IF;
 SELECT p.top_hierarchy INTO top FROM public.positions p WHERE p.id=NEW.position_id AND p.area_id=NEW.area_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'position_area' USING ERRCODE='23514'; END IF;
 IF NEW.manager_employee_id IS NULL AND NOT top AND NOT NEW.qa_hierarchy_root THEN RAISE EXCEPTION 'manager_required' USING ERRCODE='23514'; END IF;
 IF NEW.manager_employee_id=NEW.id THEN RAISE EXCEPTION 'manager_self' USING ERRCODE='23514'; END IF;
 cur:=NEW.manager_employee_id;
 WHILE cur IS NOT NULL LOOP
  IF cur=NEW.id THEN RAISE EXCEPTION 'manager_cycle' USING ERRCODE='23514'; END IF;
  depth:=depth+1; IF depth>100 THEN RAISE EXCEPTION 'manager_cycle' USING ERRCODE='23514'; END IF;
  SELECT manager_employee_id INTO cur FROM public.employees WHERE id=cur;
 END LOOP;
 NEW.display_name:=trim(NEW.given_names)||' '||trim(NEW.family_names); NEW.updated_at:=now(); RETURN NEW;
END $$;

ALTER TABLE public.employee_movements DROP CONSTRAINT employee_movements_field_check;
ALTER TABLE public.employee_movements ADD CONSTRAINT employee_movements_field_check CHECK (field IN ('given_names','family_names','site_id','area_id','position_id','contract_type_id','status','hire_date','termination_date','document_type','document_number','manager_employee_id'));
CREATE OR REPLACE FUNCTION public.record_employee_movement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f text; actor uuid:=coalesce(auth.uid(),nullif(current_setting('alfarh.actor',true),'')::uuid); pv text; nv text;
BEGIN
 FOREACH f IN ARRAY ARRAY['given_names','family_names','site_id','area_id','position_id','contract_type_id','status','hire_date','termination_date','document_type','document_number','manager_employee_id'] LOOP
  IF to_jsonb(OLD)->>f IS DISTINCT FROM to_jsonb(NEW)->>f THEN
   IF f='document_number' THEN pv:='[protegido]'; nv:='[protegido]'; ELSE pv:=to_jsonb(OLD)->>f; nv:=to_jsonb(NEW)->>f; END IF;
   INSERT INTO public.employee_movements(employee_id,field,previous_value,next_value,actor_id,effective_on) VALUES(NEW.id,f,pv,nv,actor,CURRENT_DATE);
  END IF;
 END LOOP;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(actor,'employee.update','employees',NEW.id,'changed');
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.m1_validate_employee(_d jsonb) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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
 IF st='retirado' AND term IS NULL THEN RETURN 'terminationRequired'; END IF;
 IF coalesce(_d->>'managerCode','')='' THEN
  IF NOT EXISTS(SELECT 1 FROM public.positions p WHERE p.code=_d->>'positionCode' AND p.top_hierarchy) THEN RETURN 'managerRequired'; END IF;
 ELSE
  IF trim(_d->>'managerCode')=trim(_d->>'code') THEN RETURN 'managerSelf'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE code=trim(_d->>'managerCode')) THEN RETURN 'managerCode'; END IF;
 END IF;
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.m1_apply_employee(_actor uuid,_id uuid,_d jsonb,_synthetic boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE err text; rid uuid; s uuid; a uuid; p uuid; c uuid; m uuid; term date;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('m1_employee_writes',0));
 PERFORM set_config('alfarh.actor',coalesce(_actor::text,''),true);
 err:=public.m1_validate_employee(_d);
 IF err IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error',err); END IF;
 IF _id IS NOT NULL THEN PERFORM 1 FROM public.employees WHERE id=_id FOR UPDATE; IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF; END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE code=trim(_d->>'code') AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_code'); END IF;
 IF EXISTS(SELECT 1 FROM public.employees WHERE document_type=_d->>'documentType' AND document_number=_d->>'documentNumber' AND id IS DISTINCT FROM _id) THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document'); END IF;
 SELECT id INTO s FROM public.sites WHERE code=_d->>'siteCode';
 SELECT a2.id,p2.id INTO a,p FROM public.areas a2 JOIN public.positions p2 ON p2.area_id=a2.id WHERE a2.code=_d->>'areaCode' AND p2.code=_d->>'positionCode';
 SELECT id INTO c FROM public.catalogs WHERE kind='contract' AND NOT synthetic AND code=_d->>'contractType';
 SELECT id INTO m FROM public.employees WHERE code=NULLIF(trim(_d->>'managerCode'),'');
 term:=NULLIF(_d->>'terminationDate','')::date;
 BEGIN
 IF _id IS NULL THEN
  INSERT INTO public.employees(code,document_type,document_number,display_name,given_names,family_names,site_id,area_id,position_id,contract_type_id,hire_date,termination_date,status,synthetic,manager_employee_id)
  VALUES(trim(_d->>'code'),_d->>'documentType',_d->>'documentNumber','-',trim(_d->>'givenNames'),trim(_d->>'familyNames'),s,a,p,c,(_d->>'hireDate')::date,term,_d->>'status',_synthetic,m) RETURNING id INTO rid;
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,'employee.create','employees',rid,'changed');
 ELSE
  UPDATE public.employees SET code=trim(_d->>'code'),document_type=_d->>'documentType',document_number=_d->>'documentNumber',given_names=trim(_d->>'givenNames'),family_names=trim(_d->>'familyNames'),
   site_id=s,area_id=a,position_id=p,contract_type_id=c,hire_date=(_d->>'hireDate')::date,termination_date=term,status=_d->>'status',manager_employee_id=m WHERE id=_id RETURNING id INTO rid;
 END IF;
 EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','duplicate_document');
  WHEN check_violation THEN RETURN jsonb_build_object('ok',false,'error',CASE WHEN SQLERRM IN ('manager_cycle','manager_self','manager_required') THEN SQLERRM ELSE 'invalid' END);
 END;
 RETURN jsonb_build_object('ok',true,'id',rid);
END $$;

CREATE OR REPLACE FUNCTION public.m1_retire_core(_actor uuid,_id uuid,_termination date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.employees;
BEGIN
 PERFORM set_config('alfarh.actor',coalesce(_actor::text,''),true);
 IF _termination IS NULL THEN RETURN jsonb_build_object('ok',false,'error','terminationRequired'); END IF;
 SELECT * INTO e FROM public.employees WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF;
 IF e.status='retirado' THEN RETURN jsonb_build_object('ok',false,'error','already_retired'); END IF;
 IF _termination<e.hire_date OR _termination>CURRENT_DATE+366 THEN RETURN jsonb_build_object('ok',false,'error','dates'); END IF;
 UPDATE public.employees SET status='retirado',termination_date=_termination WHERE id=_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_actor,'employee.retire','employees',_id,'changed');
 RETURN jsonb_build_object('ok',true,'id',_id);
END $$;

-- Jefatura scope also covers direct reports registered in the master
CREATE OR REPLACE FUNCTION public.can_read_employee(_employee_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.access_ready() AND (public.has_role(auth.uid(),'rrhh')
  OR (public.has_role(auth.uid(),'empleado') AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND employee_id=_employee_id))
  OR (public.has_role(auth.uid(),'jefe') AND (
     EXISTS(SELECT 1 FROM public.assignments WHERE manager_user_id=auth.uid() AND employee_id=_employee_id AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE))
     OR EXISTS(SELECT 1 FROM public.employees e JOIN public.profiles pr ON pr.employee_id=e.manager_employee_id WHERE e.id=_employee_id AND pr.id=auth.uid())))) $$;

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

REVOKE ALL ON FUNCTION public.can_read_employee(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_employee(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.m1_employee_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.m1_validate_employee(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.m1_apply_employee(uuid,uuid,jsonb,boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.m1_retire_core(uuid,uuid,date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_employee_movement() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.employee_card(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_card(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.m1_validate_employee(jsonb), public.m1_apply_employee(uuid,uuid,jsonb,boolean), public.m1_retire_core(uuid,uuid,date) TO service_role;