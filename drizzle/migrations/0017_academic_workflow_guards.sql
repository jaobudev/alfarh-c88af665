DO $$ DECLARE s text; BEGIN
 s:=pg_get_functiondef('public.tr_jobs(text,jsonb)'::regprocedure);
 s:=replace(s,$find$'emailReady',public.decision_ok('email.sender') AND public.decision_ok('m2.alert_channels')$find$,$replace$'emailReady',public.email_delivery_ready()$replace$);
 s:=replace(s,'IF NOT (public.decision_ok(''email.sender'') AND public.decision_ok(''m2.alert_channels''))','IF NOT public.email_delivery_ready()');EXECUTE s;
 s:=pg_get_functiondef('public.m5_admin(text,jsonb)'::regprocedure);
 s:=replace(s,'cid:=rid;','cid:=rid; INSERT INTO public.cycle_competencies(cycle_id,competency_id,weight) SELECT cid,k.id,(x->>''weight'')::numeric FROM jsonb_array_elements(public.decision_value(''m5.weights'')->''weights'')x JOIN public.competencies k ON k.code=x->>''code'';');
 s:=replace(s,'SELECT sum(weight) INTO total FROM public.cycle_competencies WHERE cycle_id=cid;','IF EXISTS(SELECT 1 FROM public.cycle_competencies cc JOIN public.competencies k ON k.id=cc.competency_id WHERE cc.cycle_id=cid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.decision_value(''m5.weights'')->''weights'')x WHERE x->>''code''=k.code AND (x->>''weight'')::numeric=cc.weight)) OR (SELECT count(*) FROM public.cycle_competencies WHERE cycle_id=cid)<>jsonb_array_length(public.decision_value(''m5.weights'')->''weights'') THEN RETURN jsonb_build_object(''ok'',false,''error'',''Las ponderaciones deben coincidir con la decisión aprobada.''); END IF; SELECT sum(weight) INTO total FROM public.cycle_competencies WHERE cycle_id=cid;');EXECUTE s;
END $$;
CREATE OR REPLACE FUNCTION public.academic_novelty_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE cap numeric;t public.novelty_types;BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('nov:'||NEW.employee_id::text));SELECT * INTO t FROM public.novelty_types WHERE id=NEW.type_id;
 SELECT sum(public.m6_daily_hours(NEW.employee_id,g.d::date)) INTO cap FROM generate_series(NEW.starts_on,NEW.ends_on,interval '1 day')g(d);
 IF cap IS NULL OR NEW.hours>cap OR EXISTS(SELECT 1 FROM generate_series(extract(year FROM NEW.starts_on)::int,extract(year FROM NEW.ends_on)::int)y WHERE NOT EXISTS(SELECT 1 FROM public.holiday_years h WHERE h.year=y)) THEN RAISE EXCEPTION 'Horas superiores a jornada real o calendario sin completar' USING ERRCODE='23514'; END IF;
 IF NEW.state NOT IN ('rechazada','cancelada','borrador') THEN
 IF EXISTS(SELECT 1 FROM public.novelties n WHERE n.employee_id=NEW.employee_id AND n.id<>NEW.id AND n.state NOT IN ('rechazada','cancelada','borrador') AND daterange(n.starts_on,n.ends_on,'[]') && daterange(NEW.starts_on,NEW.ends_on,'[]')) AND NOT public.m3_approved_exception(NEW.exception_id,NEW.employee_id,'m4.overlap') THEN RAISE EXCEPTION 'Solapamiento incompatible sin excepción RRHH' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM public.vacation_requests v WHERE v.employee_id=NEW.employee_id AND v.state IN ('aprobada','disfrutada') AND daterange(v.starts_on,v.ends_on,'[]') && daterange(NEW.starts_on,NEW.ends_on,'[]')) AND NOT public.m3_approved_exception(NEW.exception_id,NEW.employee_id,'m4.overlap') THEN RAISE EXCEPTION 'Solapamiento con vacaciones sin excepción RRHH' USING ERRCODE='23514'; END IF;END IF;
 IF NEW.state='aprobada' AND t.requires_support AND NOT EXISTS(SELECT 1 FROM public.document_versions v JOIN public.document_records d ON d.id=v.document_id WHERE v.id=NEW.support_version_id AND v.upload_state='cargado' AND d.employee_id=NEW.employee_id) THEN RAISE EXCEPTION 'Soporte obligatorio privado pendiente' USING ERRCODE='23514'; END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.academic_novelty_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_novelty_guard BEFORE INSERT OR UPDATE ON public.novelties FOR EACH ROW EXECUTE FUNCTION public.academic_novelty_guard();
CREATE OR REPLACE FUNCTION public.academic_vacation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE deficit numeric;BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('vac:'||NEW.employee_id::text));
 IF NEW.state<>'borrador' AND NOT public.m3_accrual_eligible(NEW.employee_id) THEN RAISE EXCEPTION 'Vínculo sin regla de vacaciones aplicable' USING ERRCODE='23514'; END IF;
 IF NEW.business_days IS DISTINCT FROM public.m3_business_days(NEW.starts_on,NEW.ends_on) THEN RAISE EXCEPTION 'Días hábiles incoherentes o año sin calendario' USING ERRCODE='23514'; END IF;
 IF NEW.seed_batch_id IS NULL AND NEW.state IN ('radicada','en_aprobacion') THEN deficit:=NEW.business_days-(public.m3_balance_core(NEW.employee_id)->>'saldo')::numeric;
 IF deficit>0 AND (deficit>COALESCE((public.decision_value('m3.advances')->>'max_days')::numeric,0) OR NOT public.m3_approved_exception(NEW.exception_id,NEW.employee_id,'m3.balance')) THEN RAISE EXCEPTION 'Anticipo requiere excepción RRHH y máximo 5 días' USING ERRCODE='23514'; END IF;END IF;
 RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.seed_provenance_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE emp uuid;batch uuid;BEGIN
 batch:=nullif(to_jsonb(NEW)->>'seed_batch_id','')::uuid;IF batch IS NULL THEN RETURN NEW;END IF;
 emp:=nullif(to_jsonb(NEW)->>'employee_id','')::uuid;
 IF emp IS NULL AND TG_TABLE_NAME='document_versions' THEN SELECT employee_id INTO emp FROM public.document_records WHERE id=NEW.document_id;END IF;
 IF emp IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=emp AND synthetic AND code ~ '^ALFA-[0-9]{3}$') THEN RAISE EXCEPTION 'Seed restringido a población sintética autorizada';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.seed_batches WHERE id=batch AND code='ACADEMICO-20261204') THEN RAISE EXCEPTION 'Procedencia administrativa no autorizada';END IF;
 RETURN NEW;END $$;
REVOKE ALL ON FUNCTION public.seed_provenance_guard() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['document_records','document_versions','vacation_requests','vacation_movements','novelties','academic_evaluations','academic_notifications','employee_work_schedules','document_applicability'] LOOP EXECUTE format('CREATE TRIGGER seed_provenance_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.seed_provenance_guard()',t);END LOOP;END $$;