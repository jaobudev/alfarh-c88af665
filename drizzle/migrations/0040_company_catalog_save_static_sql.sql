CREATE OR REPLACE FUNCTION public.company_catalog_save(_kind text, _d jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE rid uuid:=nullif(_d->>'id','')::uuid; target text; old jsonb; nextrow jsonb; activeval boolean:=coalesce((_d->>'active')::boolean,true); rev integer;
 nm text:=trim(coalesce(_d->>'name','')); ef date; et date; ckind text;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'catalog.update','company',rid); END IF;
 IF _kind NOT IN ('sites','areas','positions','projects','groups','contracts','identifications') OR coalesce(_d->>'code','') !~ '^[A-Z0-9_-]{2,30}$' OR length(nm) NOT BETWEEN 2 AND 120 THEN RETURN jsonb_build_object('ok',false,'error','Catálogo inválido.'); END IF;
 ef:=(_d->>'effectiveFrom')::date; et:=nullif(_d->>'effectiveTo','')::date;
 IF et<ef THEN RETURN jsonb_build_object('ok',false,'error','Fechas de vigencia incoherentes.'); END IF;
 target:=CASE _kind WHEN 'projects' THEN 'company_projects' WHEN 'groups' THEN 'position_groups' WHEN 'contracts' THEN 'catalogs' WHEN 'identifications' THEN 'catalogs' ELSE _kind END;
 ckind:=CASE _kind WHEN 'contracts' THEN 'contract' ELSE 'document_type' END;
 PERFORM pg_advisory_xact_lock(hashtextextended('company_catalogs',0));
 IF rid IS NOT NULL THEN
  CASE target
   WHEN 'sites' THEN SELECT to_jsonb(t) INTO old FROM public.sites t WHERE id=rid FOR UPDATE;
   WHEN 'areas' THEN SELECT to_jsonb(t) INTO old FROM public.areas t WHERE id=rid FOR UPDATE;
   WHEN 'positions' THEN SELECT to_jsonb(t) INTO old FROM public.positions t WHERE id=rid FOR UPDATE;
   WHEN 'company_projects' THEN SELECT to_jsonb(t) INTO old FROM public.company_projects t WHERE id=rid FOR UPDATE;
   WHEN 'position_groups' THEN SELECT to_jsonb(t) INTO old FROM public.position_groups t WHERE id=rid FOR UPDATE;
   ELSE SELECT to_jsonb(t) INTO old FROM public.catalogs t WHERE id=rid FOR UPDATE;
  END CASE;
  IF old IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Registro no encontrado.'); END IF;
  IF old->>'code'<>_d->>'code' THEN RETURN jsonb_build_object('ok',false,'error','El código histórico no se cambia.'); END IF;
  IF target='catalogs' AND (old->>'kind'<>ckind OR (old->>'synthetic')::boolean) THEN RETURN jsonb_build_object('ok',false,'error','Tipo de catálogo incompatible.'); END IF;
  CASE target
   WHEN 'sites' THEN UPDATE public.sites SET name=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
   WHEN 'areas' THEN UPDATE public.areas SET name=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
   WHEN 'positions' THEN UPDATE public.positions SET name=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
   WHEN 'company_projects' THEN UPDATE public.company_projects SET name=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
   WHEN 'position_groups' THEN UPDATE public.position_groups SET name=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
   ELSE UPDATE public.catalogs SET label=nm,active=activeval,effective_from=ef,effective_to=et WHERE id=rid;
  END CASE;
 ELSE
  rid:=gen_random_uuid();
  CASE target
   WHEN 'catalogs' THEN INSERT INTO public.catalogs(id,kind,code,label,synthetic,active,effective_from,effective_to) VALUES(rid,ckind,_d->>'code',nm,false,activeval,ef,et);
   WHEN 'positions' THEN INSERT INTO public.positions(id,code,name,area_id,synthetic,active,effective_from,effective_to) VALUES(rid,_d->>'code',nm,(_d->>'areaId')::uuid,false,activeval,ef,et);
   WHEN 'sites' THEN INSERT INTO public.sites(id,code,name,synthetic,active,effective_from,effective_to) VALUES(rid,_d->>'code',nm,false,activeval,ef,et);
   WHEN 'areas' THEN INSERT INTO public.areas(id,code,name,synthetic,active,effective_from,effective_to) VALUES(rid,_d->>'code',nm,false,activeval,ef,et);
   WHEN 'company_projects' THEN INSERT INTO public.company_projects(id,code,name,active,effective_from,effective_to) VALUES(rid,_d->>'code',nm,activeval,ef,et);
   ELSE INSERT INTO public.position_groups(id,code,name,active,effective_from,effective_to) VALUES(rid,_d->>'code',nm,activeval,ef,et);
  END CASE;
 END IF;
 IF target='sites' THEN UPDATE public.sites SET city=nullif(trim(_d->>'city'),''),address=nullif(trim(_d->>'address'),''),work_schedule=_d->'workSchedule' WHERE id=rid;
 ELSIF target='positions' THEN UPDATE public.positions SET area_id=(_d->>'areaId')::uuid,group_id=nullif(_d->>'groupId','')::uuid WHERE id=rid; END IF;
 CASE target
  WHEN 'sites' THEN SELECT to_jsonb(t) INTO nextrow FROM public.sites t WHERE id=rid;
  WHEN 'areas' THEN SELECT to_jsonb(t) INTO nextrow FROM public.areas t WHERE id=rid;
  WHEN 'positions' THEN SELECT to_jsonb(t) INTO nextrow FROM public.positions t WHERE id=rid;
  WHEN 'company_projects' THEN SELECT to_jsonb(t) INTO nextrow FROM public.company_projects t WHERE id=rid;
  WHEN 'position_groups' THEN SELECT to_jsonb(t) INTO nextrow FROM public.position_groups t WHERE id=rid;
  ELSE SELECT to_jsonb(t) INTO nextrow FROM public.catalogs t WHERE id=rid;
 END CASE;
 UPDATE public.company_settings SET revision=revision+1,updated_by=auth.uid(),updated_at=now() WHERE id RETURNING revision INTO rev;
 INSERT INTO public.company_config_history(revision,resource,resource_id,before_value,after_value,actor_id) VALUES(rev,_kind,rid,old,nextrow,auth.uid());
 PERFORM public.record_audit(auth.uid(),'catalog.update',_kind,rid,'allowed');
 RETURN jsonb_build_object('ok',true,'id',rid);
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','El código ya existe.'); WHEN foreign_key_violation OR invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Relación de catálogo inválida.'); END $function$;
REVOKE EXECUTE ON FUNCTION public.company_catalog_save(text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_catalog_save(text,jsonb) TO authenticated, service_role;