CREATE TABLE public.novelty_daily_hours(novelty_id uuid NOT NULL REFERENCES public.novelties(id),day date NOT NULL,hours numeric NOT NULL CHECK(hours>=0 AND hours<=24),PRIMARY KEY(novelty_id,day));
GRANT ALL ON public.novelty_daily_hours TO service_role;
ALTER TABLE public.novelty_daily_hours ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.m4_set_daily_hours(_novelty uuid,_days jsonb,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n public.novelties;total numeric;BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'novelty.daily_hours','novelties',_novelty);END IF;
 SELECT * INTO n FROM public.novelties WHERE id=_novelty FOR UPDATE;IF n.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Novedad inexistente.');END IF;
 IF length(trim(COALESCE(_reason,'')))<10 THEN RETURN jsonb_build_object('ok',false,'error','La distribución requiere fundamento.');END IF;
 SELECT sum((x->>'hours')::numeric) INTO total FROM jsonb_array_elements(_days)x;
 IF total IS DISTINCT FROM n.hours OR EXISTS(SELECT 1 FROM jsonb_array_elements(_days)x WHERE (x->>'day')::date NOT BETWEEN n.starts_on AND n.ends_on OR (x->>'hours')::numeric<0 OR (x->>'hours')::numeric>public.m6_daily_hours(n.employee_id,(x->>'day')::date)) THEN RETURN jsonb_build_object('ok',false,'error','Las horas deben coincidir con el total y con cada jornada real.');END IF;
 DELETE FROM public.novelty_daily_hours WHERE novelty_id=_novelty;
 INSERT INTO public.novelty_daily_hours(novelty_id,day,hours) SELECT _novelty,(x->>'day')::date,(x->>'hours')::numeric FROM jsonb_array_elements(_days)x;
 INSERT INTO public.novelty_history(novelty_id,action,from_state,to_state,changed_fields,actor_id,reason) VALUES(_novelty,'distribuir_horas',n.state,n.state,ARRAY['daily_hours'],auth.uid(),_reason);
 PERFORM public.record_audit(auth.uid(),'novelty.daily_hours','novelties',_novelty,'changed');RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN unique_violation OR invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Días duplicados o inválidos.');END $$;
REVOKE ALL ON FUNCTION public.m4_set_daily_hours(uuid,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m4_set_daily_hours(uuid,jsonb,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.m6_novelty_day_hours(_novelty uuid,_day date) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT CASE WHEN n.starts_on=n.ends_on THEN n.hours WHEN EXISTS(SELECT 1 FROM public.novelty_daily_hours WHERE novelty_id=n.id) THEN COALESCE((SELECT hours FROM public.novelty_daily_hours WHERE novelty_id=n.id AND day=_day),0) ELSE NULL END FROM public.novelties n WHERE n.id=_novelty AND _day BETWEEN n.starts_on AND n.ends_on $$;
REVOKE ALL ON FUNCTION public.m6_novelty_day_hours(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m6_novelty_day_hours(uuid,date) TO service_role;
DO $$ DECLARE s text;BEGIN
 s:=pg_get_functiondef('public.m6_indicators(date,date,date,uuid,uuid,uuid)'::regprocedure);
 s:=replace(s,'n.hours/NULLIF(public.m3_business_days(n.starts_on,n.ends_on),0)','public.m6_novelty_day_hours(n.id,d.work_day)');
 s:=replace(s,'IF missing_hours THEN sched:=NULL; END IF;','IF missing_hours OR EXISTS(SELECT 1 FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id WHERE n.state=''aprobada'' AND n.starts_on<>n.ends_on AND n.starts_on<=_to AND n.ends_on>=_from AND (public.decision_value(''m6.absence_eligibility'')->''included_codes'' ? t.code OR public.decision_value(''m6.absence_eligibility'')->''separate_license_codes'' ? t.code) AND NOT EXISTS(SELECT 1 FROM public.novelty_daily_hours h WHERE h.novelty_id=n.id) AND EXISTS(SELECT 1 FROM public.m6_population(LEAST(n.ends_on,_to),_site,_area,_contract)p WHERE p.id=n.employee_id)) THEN sched:=NULL; END IF;');
 s:=replace(s,'Calendario anual o jornada pendientes','Calendario, jornada o distribución diaria de horas pendientes');EXECUTE s;
 s:=pg_get_functiondef('public.m4_list(uuid)'::regprocedure);s:=replace(s,$find$'id',n.id,'employee',e.display_name$find$,$replace$'id',n.id,'employeeId',e.id,'employee',e.display_name$replace$);EXECUTE s;
END $$;