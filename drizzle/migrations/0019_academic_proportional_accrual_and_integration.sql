CREATE OR REPLACE FUNCTION public.m3_accrued_days(_employee uuid,_cutoff date) RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.employees;last_day date;months int;anchor date;next_anchor date;unit numeric;BEGIN
 SELECT * INTO e FROM public.employees WHERE id=_employee;
 IF NOT public.m3_accrual_eligible(_employee) THEN RETURN NULL;END IF;
 last_day:=LEAST(_cutoff,COALESCE(e.termination_date,_cutoff));IF last_day<e.hire_date THEN RETURN 0;END IF;
 months:=extract(year FROM age(last_day,e.hire_date))::int*12+extract(month FROM age(last_day,e.hire_date))::int;
 anchor:=(e.hire_date+make_interval(months=>months))::date;next_anchor:=(e.hire_date+make_interval(months=>months+1))::date;
 unit:=(public.decision_value('m3.accrual')->>'days_per_complete_month')::numeric;
 RETURN round(months*unit+(last_day-anchor)::numeric/NULLIF(next_anchor-anchor,0)*unit,2);
END $$;
REVOKE ALL ON FUNCTION public.m3_accrued_days(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m3_accrued_days(uuid,date) TO service_role;
UPDATE public.employees e SET position_id=p.id,area_id=p.area_id FROM public.positions p WHERE e.code='ALFA-002' AND e.synthetic AND p.code='DIRECTOR-SEDE';
CREATE OR REPLACE FUNCTION public.email_claim_batch(_limit integer) RETURNS TABLE(id uuid,recipient_id uuid,event_code text,resource_id uuid,attempts integer) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.email_outbox o SET status='enviando',attempts=o.attempts+1 WHERE public.email_delivery_ready() AND public.access_ready() AND o.id IN(SELECT x.id FROM public.email_outbox x WHERE x.status='pendiente' AND x.next_attempt_at<=now() ORDER BY x.created_at LIMIT LEAST(GREATEST(_limit,1),50) FOR UPDATE SKIP LOCKED) RETURNING o.id,o.recipient_id,o.event_code,o.resource_id,o.attempts $$;
-- Service dispatcher has no application identity; disabled sender is still checked before any reservation.
CREATE OR REPLACE FUNCTION public.email_claim_batch(_limit integer) RETURNS TABLE(id uuid,recipient_id uuid,event_code text,resource_id uuid,attempts integer) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.email_outbox o SET status='enviando',attempts=o.attempts+1 WHERE public.email_delivery_ready() AND public.decision_ok('security.activation_evidence') AND o.id IN(SELECT x.id FROM public.email_outbox x WHERE x.status='pendiente' AND x.next_attempt_at<=now() ORDER BY x.created_at LIMIT LEAST(GREATEST(_limit,1),50) FOR UPDATE SKIP LOCKED) RETURNING o.id,o.recipient_id,o.event_code,o.resource_id,o.attempts $$;
CREATE OR REPLACE FUNCTION public.academic_notifications_for_me() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'academic.notifications','academic_notifications',NULL);END IF;
 RETURN jsonb_build_object('ok',true,'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'event',event_code,'createdAt',created_at,'synthetic',true)),'[]') FROM public.academic_notifications WHERE employee_id=public.my_employee()));END $$;
REVOKE ALL ON FUNCTION public.academic_notifications_for_me() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.academic_notifications_for_me() TO authenticated,service_role;