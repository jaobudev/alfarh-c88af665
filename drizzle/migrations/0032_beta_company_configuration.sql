CREATE TABLE public.company_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), revision integer NOT NULL DEFAULT 1,
 legal_name text NOT NULL DEFAULT 'Alfa S.A.S.', trade_name text, app_name text NOT NULL DEFAULT 'AlfaRH',
 nit text, address text, city text, website_domain text,
 theme text NOT NULL DEFAULT 'original' CHECK(theme IN ('original','forest','ruby')),
 logo_id uuid, favicon_id uuid,
 future_login_domains jsonb NOT NULL DEFAULT '[]', future_domain_restriction boolean NOT NULL DEFAULT true,
 support_email text, alerts_email text, recovery_enabled boolean NOT NULL DEFAULT false CHECK(NOT recovery_enabled),
 rrhh_user_delegation boolean NOT NULL DEFAULT false CHECK(NOT rrhh_user_delegation),
 updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.company_settings TO service_role;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.company_settings(id) VALUES(true);
CREATE TABLE public.company_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('logo','favicon')),
 storage_path text NOT NULL UNIQUE, mime_type text NOT NULL CHECK(mime_type IN ('image/png','image/jpeg')),
 size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 1 AND 2097152), ready boolean NOT NULL DEFAULT false,
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.company_assets TO service_role;
ALTER TABLE public.company_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ADD CONSTRAINT company_logo_fk FOREIGN KEY(logo_id) REFERENCES public.company_assets(id);
ALTER TABLE public.company_settings ADD CONSTRAINT company_favicon_fk FOREIGN KEY(favicon_id) REFERENCES public.company_assets(id);
CREATE TABLE public.company_config_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, revision integer NOT NULL,
 resource text NOT NULL, resource_id uuid, before_value jsonb, after_value jsonb NOT NULL,
 actor_id uuid, recorded_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.company_config_history TO service_role;
ALTER TABLE public.company_config_history ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER company_history_append_only BEFORE UPDATE OR DELETE ON public.company_config_history FOR EACH ROW EXECUTE FUNCTION public.append_only();
INSERT INTO public.company_config_history(revision,resource,after_value) SELECT revision,'company',to_jsonb(s) FROM public.company_settings s;
ALTER TABLE public.sites ADD COLUMN active boolean NOT NULL DEFAULT true, ADD COLUMN city text, ADD COLUMN address text, ADD COLUMN work_schedule jsonb, ADD COLUMN effective_from date NOT NULL DEFAULT CURRENT_DATE, ADD COLUMN effective_to date;
ALTER TABLE public.areas ADD COLUMN active boolean NOT NULL DEFAULT true, ADD COLUMN effective_from date NOT NULL DEFAULT CURRENT_DATE, ADD COLUMN effective_to date;
ALTER TABLE public.positions ADD COLUMN active boolean NOT NULL DEFAULT true, ADD COLUMN effective_from date NOT NULL DEFAULT CURRENT_DATE, ADD COLUMN effective_to date;
ALTER TABLE public.catalogs ADD COLUMN active boolean NOT NULL DEFAULT true, ADD COLUMN effective_from date NOT NULL DEFAULT CURRENT_DATE, ADD COLUMN effective_to date;
CREATE TABLE public.company_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
 active boolean NOT NULL DEFAULT true, effective_from date NOT NULL DEFAULT CURRENT_DATE, effective_to date,
 CHECK(effective_to IS NULL OR effective_to>=effective_from)
);
GRANT ALL ON public.company_projects TO service_role;
ALTER TABLE public.company_projects ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.position_groups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
 active boolean NOT NULL DEFAULT true, effective_from date NOT NULL DEFAULT CURRENT_DATE, effective_to date,
 CHECK(effective_to IS NULL OR effective_to>=effective_from)
);
GRANT ALL ON public.position_groups TO service_role;
ALTER TABLE public.position_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positions ADD COLUMN group_id uuid REFERENCES public.position_groups(id);
CREATE TABLE public.project_sites (
 project_id uuid NOT NULL REFERENCES public.company_projects(id), site_id uuid NOT NULL REFERENCES public.sites(id),
 PRIMARY KEY(project_id,site_id), active boolean NOT NULL DEFAULT true
);
GRANT ALL ON public.project_sites TO service_role;
ALTER TABLE public.project_sites ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.area_placements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), area_id uuid NOT NULL REFERENCES public.areas(id),
 site_id uuid NOT NULL REFERENCES public.sites(id), project_id uuid REFERENCES public.company_projects(id),
 active boolean NOT NULL DEFAULT true, UNIQUE NULLS NOT DISTINCT(area_id,site_id,project_id)
);
GRANT ALL ON public.area_placements TO service_role;
ALTER TABLE public.area_placements ENABLE ROW LEVEL SECURITY;
CREATE INDEX company_history_recent ON public.company_config_history(recorded_at DESC);
CREATE OR REPLACE FUNCTION public.company_public_brand() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('appName',s.app_name,'legalName',s.legal_name,'tradeName',s.trade_name,'theme',s.theme,'revision',s.revision,
 'logoPath',(SELECT storage_path FROM public.company_assets WHERE id=s.logo_id AND ready AND kind='logo'),
 'logoMime',(SELECT mime_type FROM public.company_assets WHERE id=s.logo_id AND ready AND kind='logo'),
 'faviconPath',(SELECT storage_path FROM public.company_assets WHERE id=s.favicon_id AND ready AND kind='favicon'),
 'faviconMime',(SELECT mime_type FROM public.company_assets WHERE id=s.favicon_id AND ready AND kind='favicon')) FROM public.company_settings s WHERE id
$$;
REVOKE ALL ON FUNCTION public.company_public_brand() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_public_brand() TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.company_settings_view() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'company.read','company',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'settings',(SELECT jsonb_build_object('revision',revision,'legalName',legal_name,'tradeName',trade_name,'appName',app_name,'nit',nit,'address',address,'city',city,'websiteDomain',website_domain,'theme',theme,'logoId',logo_id,'faviconId',favicon_id,'futureLoginDomains',future_login_domains,'futureDomainRestriction',future_domain_restriction,'supportEmail',support_email,'alertsEmail',alerts_email,'recoveryEnabled',recovery_enabled,'rrhhUserDelegation',rrhh_user_delegation) FROM public.company_settings WHERE id),
 'security',(SELECT jsonb_object_agg(key,value) FROM public.business_decisions WHERE key IN ('security.password_policy','security.lock_duration','security.session_lifetime','security.mfa_roles','security.initial_password_change')),
 'emailEnabled',public.email_delivery_ready(),
 'sites',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active,'city',city,'address',address,'workSchedule',work_schedule,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY name),'[]') FROM public.sites),
 'areas',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY name),'[]') FROM public.areas),
 'positions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active,'areaId',area_id,'groupId',group_id,'topHierarchy',top_hierarchy,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY name),'[]') FROM public.positions),
 'projects',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY name),'[]') FROM public.company_projects),
 'groups',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'active',active,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY name),'[]') FROM public.position_groups),
 'contracts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',label,'active',active,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY label),'[]') FROM public.catalogs WHERE kind='contract' AND NOT synthetic),
 'identifications',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'code',code,'name',label,'active',active,'effectiveFrom',effective_from,'effectiveTo',effective_to) ORDER BY label),'[]') FROM public.catalogs WHERE kind='document_type' AND NOT synthetic),
 'projectSites',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM public.project_sites t WHERE active),
 'areaPlacements',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM public.area_placements t WHERE active),
 'history',(SELECT coalesce(jsonb_agg(to_jsonb(h)),'[]') FROM (SELECT revision,resource,recorded_at FROM public.company_config_history ORDER BY id DESC LIMIT 30)h));
END $$;
CREATE OR REPLACE FUNCTION public.company_settings_save(_revision integer,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old public.company_settings; newrow public.company_settings;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'company.update','company',NULL); END IF;
 SELECT * INTO old FROM public.company_settings WHERE id FOR UPDATE;
 IF old.revision<>_revision THEN RETURN jsonb_build_object('ok',false,'error','La configuración cambió. Recarga antes de guardar.'); END IF;
 IF length(trim(coalesce(_d->>'legalName',''))) NOT BETWEEN 2 AND 160 OR length(trim(coalesce(_d->>'appName',''))) NOT BETWEEN 2 AND 60 OR coalesce(_d->>'theme','') NOT IN ('original','forest','ruby') THEN RETURN jsonb_build_object('ok',false,'error','Nombre o identidad visual inválidos.'); END IF;
 IF _d ? 'recoveryEnabled' AND (_d->>'recoveryEnabled')::boolean OR _d ? 'rrhhUserDelegation' AND (_d->>'rrhhUserDelegation')::boolean THEN RETURN jsonb_build_object('ok',false,'error','Recuperación y delegación todavía no habilitadas.'); END IF;
 UPDATE public.company_settings SET legal_name=trim(_d->>'legalName'),trade_name=nullif(trim(_d->>'tradeName'),''),app_name=trim(_d->>'appName'),nit=nullif(trim(_d->>'nit'),''),address=nullif(trim(_d->>'address'),''),city=nullif(trim(_d->>'city'),''),website_domain=nullif(trim(_d->>'websiteDomain'),''),theme=_d->>'theme',future_login_domains=coalesce(_d->'futureLoginDomains','[]'),future_domain_restriction=coalesce((_d->>'futureDomainRestriction')::boolean,true),support_email=nullif(trim(_d->>'supportEmail'),''),alerts_email=nullif(trim(_d->>'alertsEmail'),''),revision=revision+1,updated_by=auth.uid(),updated_at=now() WHERE id RETURNING * INTO newrow;
 INSERT INTO public.company_config_history(revision,resource,before_value,after_value,actor_id) VALUES(newrow.revision,'company',to_jsonb(old),to_jsonb(newrow),auth.uid());
 PERFORM public.record_audit(auth.uid(),'company.update','company',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'revision',newrow.revision);
END $$;
CREATE OR REPLACE FUNCTION public.company_catalog_save(_kind text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE rid uuid:=nullif(_d->>'id','')::uuid; target text; labelcol text; old jsonb; nextrow jsonb; activeval boolean:=coalesce((_d->>'active')::boolean,true); rev integer;
BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'catalog.update','company',rid); END IF;
 IF _kind NOT IN ('sites','areas','positions','projects','groups','contracts','identifications') OR coalesce(_d->>'code','') !~ '^[A-Z0-9_-]{2,30}$' OR length(trim(coalesce(_d->>'name',''))) NOT BETWEEN 2 AND 120 THEN RETURN jsonb_build_object('ok',false,'error','Catálogo inválido.'); END IF;
 IF nullif(_d->>'effectiveTo','')::date<(_d->>'effectiveFrom')::date THEN RETURN jsonb_build_object('ok',false,'error','Fechas de vigencia incoherentes.'); END IF;
 target:=CASE _kind WHEN 'projects' THEN 'company_projects' WHEN 'groups' THEN 'position_groups' WHEN 'contracts' THEN 'catalogs' WHEN 'identifications' THEN 'catalogs' ELSE _kind END; labelcol:=CASE WHEN target='catalogs' THEN 'label' ELSE 'name' END;
 PERFORM pg_advisory_xact_lock(hashtextextended('company_catalogs',0));
 IF rid IS NOT NULL THEN
  EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 FOR UPDATE',target) INTO old USING rid;
  IF old IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Registro no encontrado.'); END IF;
  IF old->>'code'<>_d->>'code' THEN RETURN jsonb_build_object('ok',false,'error','El código histórico no se cambia.'); END IF;
  IF target='catalogs' AND (old->>'kind'<>CASE _kind WHEN 'contracts' THEN 'contract' ELSE 'document_type' END OR (old->>'synthetic')::boolean) THEN RETURN jsonb_build_object('ok',false,'error','Tipo de catálogo incompatible.'); END IF;
  EXECUTE format('UPDATE public.%I SET %I=$2,active=$3,effective_from=$4,effective_to=$5 WHERE id=$1 RETURNING to_jsonb(%I)',target,labelcol,target) INTO nextrow USING rid,trim(_d->>'name'),activeval,(_d->>'effectiveFrom')::date,nullif(_d->>'effectiveTo','')::date;
 ELSE
  rid:=gen_random_uuid();
  IF target='catalogs' THEN INSERT INTO public.catalogs(id,kind,code,label,synthetic,active,effective_from,effective_to) VALUES(rid,CASE _kind WHEN 'contracts' THEN 'contract' ELSE 'document_type' END,_d->>'code',trim(_d->>'name'),false,activeval,(_d->>'effectiveFrom')::date,nullif(_d->>'effectiveTo','')::date);
  ELSIF target='positions' THEN INSERT INTO public.positions(id,code,name,area_id,synthetic,active,effective_from,effective_to) VALUES(rid,_d->>'code',trim(_d->>'name'),(_d->>'areaId')::uuid,false,activeval,(_d->>'effectiveFrom')::date,nullif(_d->>'effectiveTo','')::date);
  ELSIF target IN ('sites','areas') THEN EXECUTE format('INSERT INTO public.%I(id,code,name,synthetic,active,effective_from,effective_to) VALUES($1,$2,$3,false,$4,$5,$6)',target) USING rid,_d->>'code',trim(_d->>'name'),activeval,(_d->>'effectiveFrom')::date,nullif(_d->>'effectiveTo','')::date;
  ELSE EXECUTE format('INSERT INTO public.%I(id,code,name,active,effective_from,effective_to) VALUES($1,$2,$3,$4,$5,$6)',target) USING rid,_d->>'code',trim(_d->>'name'),activeval,(_d->>'effectiveFrom')::date,nullif(_d->>'effectiveTo','')::date; END IF;
 END IF;
 IF target='sites' THEN UPDATE public.sites SET city=nullif(trim(_d->>'city'),''),address=nullif(trim(_d->>'address'),''),work_schedule=_d->'workSchedule' WHERE id=rid;
 ELSIF target='positions' THEN UPDATE public.positions SET area_id=(_d->>'areaId')::uuid,group_id=nullif(_d->>'groupId','')::uuid WHERE id=rid; END IF;
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1',target) INTO nextrow USING rid;
 UPDATE public.company_settings SET revision=revision+1,updated_by=auth.uid(),updated_at=now() WHERE id RETURNING revision INTO rev;
 INSERT INTO public.company_config_history(revision,resource,resource_id,before_value,after_value,actor_id) VALUES(rev,_kind,rid,old,nextrow,auth.uid());
 PERFORM public.record_audit(auth.uid(),'catalog.update',_kind,rid,'allowed');
 RETURN jsonb_build_object('ok',true,'id',rid);
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','El código ya existe.'); WHEN foreign_key_violation OR invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Relación de catálogo inválida.'); END $$;
CREATE OR REPLACE FUNCTION public.company_relation_save(_kind text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE rev integer; BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'catalog.link','company',NULL); END IF;
 IF _kind='projectSite' THEN INSERT INTO public.project_sites(project_id,site_id,active) VALUES((_d->>'projectId')::uuid,(_d->>'siteId')::uuid,(_d->>'active')::boolean) ON CONFLICT(project_id,site_id) DO UPDATE SET active=excluded.active;
 ELSIF _kind='areaPlacement' THEN
  IF nullif(_d->>'projectId','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.project_sites WHERE project_id=(_d->>'projectId')::uuid AND site_id=(_d->>'siteId')::uuid AND active) THEN RETURN jsonb_build_object('ok',false,'error','El proyecto no está vinculado a esta sede.'); END IF;
  INSERT INTO public.area_placements(area_id,site_id,project_id,active) VALUES((_d->>'areaId')::uuid,(_d->>'siteId')::uuid,nullif(_d->>'projectId','')::uuid,(_d->>'active')::boolean) ON CONFLICT(area_id,site_id,project_id) DO UPDATE SET active=excluded.active;
 ELSE RETURN jsonb_build_object('ok',false,'error','Relación desconocida.'); END IF;
 UPDATE public.company_settings SET revision=revision+1,updated_by=auth.uid(),updated_at=now() WHERE id RETURNING revision INTO rev;
 INSERT INTO public.company_config_history(revision,resource,after_value,actor_id) VALUES(rev,_kind,_d,auth.uid());
 PERFORM public.record_audit(auth.uid(),'catalog.link','company',NULL,'allowed'); RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN foreign_key_violation THEN RETURN jsonb_build_object('ok',false,'error','La sede, área o proyecto ya no existe.'); END $$;
CREATE OR REPLACE FUNCTION public.company_asset_prepare(_kind text,_mime text,_size integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE asset uuid:=gen_random_uuid(); path text; BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'branding.upload','company',NULL); END IF;
 IF _kind NOT IN ('logo','favicon') OR _mime NOT IN ('image/png','image/jpeg') OR _size NOT BETWEEN 1 AND 2097152 THEN RETURN jsonb_build_object('ok',false,'error','Solo PNG/JPG de hasta 2 MB.'); END IF;
 path:='company-branding/'||asset::text||CASE _mime WHEN 'image/png' THEN '.png' ELSE '.jpg' END;
 INSERT INTO public.company_assets(id,kind,storage_path,mime_type,size_bytes,created_by) VALUES(asset,_kind,path,_mime,_size,auth.uid()); RETURN jsonb_build_object('ok',true,'id',asset,'path',path);
END $$;
CREATE OR REPLACE FUNCTION public.company_asset_finish(_asset uuid,_success boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.company_assets; rev integer; BEGIN
 IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'branding.update','company',NULL); END IF;
 SELECT * INTO a FROM public.company_assets WHERE id=_asset AND created_by=auth.uid() FOR UPDATE;
 IF a.id IS NULL OR NOT _success THEN RETURN jsonb_build_object('ok',false,'error','La imagen no se guardó.'); END IF;
 UPDATE public.company_assets SET ready=true WHERE id=_asset;
 UPDATE public.company_settings SET logo_id=CASE WHEN a.kind='logo' THEN a.id ELSE logo_id END,favicon_id=CASE WHEN a.kind='favicon' THEN a.id ELSE favicon_id END,revision=revision+1,updated_by=auth.uid(),updated_at=now() WHERE id RETURNING revision INTO rev;
 INSERT INTO public.company_config_history(revision,resource,resource_id,after_value,actor_id) VALUES(rev,'branding',a.id,jsonb_build_object('kind',a.kind,'asset',a.id),auth.uid());
 PERFORM public.record_audit(auth.uid(),'branding.update','company',a.id,'allowed'); RETURN jsonb_build_object('ok',true);
END $$;
DO $$ DECLARE f text; BEGIN FOREACH f IN ARRAY ARRAY['company_settings_view()','company_settings_save(integer,jsonb)','company_catalog_save(text,jsonb)','company_relation_save(text,jsonb)','company_asset_prepare(text,text,integer)','company_asset_finish(uuid,boolean)'] LOOP EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon'; EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO authenticated,service_role'; END LOOP; END $$;
-- Preserve historical references while excluding retired catalogs from new M1 writes.
DO $$ DECLARE s text; BEGIN s:=pg_get_functiondef('public.m1_validate_employee(jsonb)'::regprocedure); s:=replace(s,'kind=''document_type'' AND NOT synthetic','kind=''document_type'' AND NOT synthetic AND active AND effective_from<=CURRENT_DATE AND (effective_to IS NULL OR effective_to>=CURRENT_DATE)'); s:=replace(s,'public.sites WHERE code=','public.sites WHERE active AND (effective_to IS NULL OR effective_to>=CURRENT_DATE) AND code='); s:=replace(s,'public.areas WHERE code=','public.areas WHERE active AND (effective_to IS NULL OR effective_to>=CURRENT_DATE) AND code='); s:=replace(s,'WHERE p.code=_d','WHERE p.active AND a.active AND (p.effective_to IS NULL OR p.effective_to>=CURRENT_DATE) AND p.code=_d'); s:=replace(s,'kind=''contract'' AND NOT synthetic AND code=','kind=''contract'' AND NOT synthetic AND active AND (effective_to IS NULL OR effective_to>=CURRENT_DATE) AND code='); EXECUTE s; END $$;