-- Candidate entrypoint only; does NOT install extensions, create schedules or run jobs.
-- Existing approved calendar: daily 07:00 America/Bogota. Keep enable flag and retry policy.
CREATE FUNCTION public.beta_scheduled_expiry_tick() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.scheduled_jobs; calendar jsonb; local_now timestamp;
BEGIN
 IF NOT public.academic_data_ready() AND NOT public.decision_ok('security.activation_evidence') THEN RETURN jsonb_build_object('ok',false,'error','Acceso no habilitado.');END IF;
 IF NOT public.decision_ok('m2.alert_calendar') OR NOT public.decision_ok('m2.alert_timezone') THEN RETURN jsonb_build_object('ok',false,'error','Calendario sin aprobación.');END IF;
 SELECT * INTO j FROM public.scheduled_jobs WHERE code='m2.expiry_review';
 IF j.code IS NULL OR NOT j.enabled THEN RETURN jsonb_build_object('ok',true,'skipped',true,'reason','Tarea deshabilitada.');END IF;
 calendar:=public.decision_value('m2.alert_calendar');
 local_now:=now() AT TIME ZONE (public.decision_value('m2.alert_timezone')->>'zone');
 IF local_now::time < (calendar->>'local_time')::time THEN RETURN jsonb_build_object('ok',true,'skipped',true,'reason','Antes de la hora aprobada.');END IF;
 RETURN public.job_run_expiry_core(NULL,'programado');
END $$;
REVOKE ALL ON FUNCTION public.beta_scheduled_expiry_tick() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_scheduled_expiry_tick() TO service_role;
