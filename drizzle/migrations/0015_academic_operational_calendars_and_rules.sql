CREATE OR REPLACE FUNCTION public.colombia_holidays(_year integer) RETURNS TABLE(day date,label text) LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE a int;b int;c int;d int;e int;f int;g int;h int;i int;k int;l int;m int;n int;ep date;r record;
BEGIN
 IF _year NOT BETWEEN 1900 AND 2200 THEN RAISE EXCEPTION 'Año fuera de rango'; END IF;
 a:=_year%19;b:=_year/100;c:=_year%100;d:=b/4;e:=b%4;f:=(b+8)/25;g:=(b-f+1)/3;h:=(19*a+b-d-g+15)%30;i:=c/4;k:=c%4;l:=(32+2*e+2*i-h-k)%7;m:=(a+11*h+22*l)/451;n:=h+l-7*m+114;ep:=make_date(_year,n/31,n%31+1);
 RETURN QUERY SELECT make_date(_year,v.mo,v.da),v.la FROM (VALUES(1,1,'Año Nuevo'),(5,1,'Día del Trabajo'),(7,20,'Independencia de Colombia'),(8,7,'Batalla de Boyacá'),(12,8,'Inmaculada Concepción'),(12,25,'Navidad')) v(mo,da,la);
 FOR r IN SELECT make_date(_year,v.mo,v.da) dt,v.la FROM (VALUES(1,6,'Reyes Magos'),(3,19,'San José'),(6,29,'San Pedro y San Pablo'),(8,15,'Asunción'),(10,12,'Día de la Raza'),(11,1,'Todos los Santos'),(11,11,'Independencia de Cartagena')) v(mo,da,la) LOOP day:=r.dt+((8-extract(isodow FROM r.dt)::int)%7);label:=r.la;RETURN NEXT;END LOOP;
 day:=ep-3;label:='Jueves Santo';RETURN NEXT;day:=ep-2;label:='Viernes Santo';RETURN NEXT;
 day:=ep+43;label:='Ascensión';RETURN NEXT;day:=ep+64;label:='Corpus Christi';RETURN NEXT;day:=ep+71;label:='Sagrado Corazón';RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.colombia_holidays(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.colombia_holidays(integer) TO service_role;
INSERT INTO public.holidays(day,label,created_by,source_reference,seed_batch_id) SELECT h.day,string_agg(h.label,' / ' ORDER BY h.label),'a1fa0000-2026-4000-8000-000000000004','Ley 51 de 1983; Pascua gregoriana (Meeus/Jones/Butcher); traslados al lunes; años 2025–2027','a1fa0000-2026-4000-8000-000000000004' FROM generate_series(2025,2027) y CROSS JOIN LATERAL public.colombia_holidays(y) h GROUP BY h.day ON CONFLICT(day) DO NOTHING;
CREATE TABLE public.holiday_years(year integer PRIMARY KEY,source_reference text NOT NULL,loaded_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.holiday_years TO service_role;
ALTER TABLE public.holiday_years ENABLE ROW LEVEL SECURITY;
INSERT INTO public.holiday_years(year,source_reference) SELECT y,'Ley 51 de 1983; Pascua gregoriana y traslados; autorización 04/12/2026' FROM generate_series(2025,2027)y;
CREATE OR REPLACE FUNCTION public.m3_extend_holidays(_year integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'calendar.extend','holidays',NULL); END IF;
 IF NOT public.decision_ok('m3.holidays') OR NOT COALESCE((public.decision_value('m3.holidays')->>'extensible')::boolean,false) THEN RETURN public.blocked('m3.holidays'); END IF;
 INSERT INTO public.holidays(day,label,created_by,source_reference) SELECT h.day,string_agg(h.label,' / '),auth.uid(),'Ley 51 de 1983; Pascua gregoriana y traslados; ampliación anual' FROM public.colombia_holidays(_year)h GROUP BY h.day ON CONFLICT(day) DO NOTHING;
 INSERT INTO public.holiday_years(year,source_reference) VALUES(_year,'Ley 51 de 1983; ampliación anual RRHH') ON CONFLICT(year) DO NOTHING;
 PERFORM public.record_audit(auth.uid(),'calendar.extend','holidays',NULL,'changed'); RETURN jsonb_build_object('ok',true,'year',_year);
END $$;
REVOKE ALL ON FUNCTION public.m3_extend_holidays(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m3_extend_holidays(integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.m3_business_days(_from date,_to date) RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE wd jsonb:=public.decision_value('m3.calendar')->'workdays'; BEGIN
 IF wd IS NULL OR NOT public.decision_ok('m3.holidays') OR EXISTS(SELECT 1 FROM generate_series(extract(year FROM _from)::int,extract(year FROM _to)::int)y WHERE NOT EXISTS(SELECT 1 FROM public.holiday_years h WHERE h.year=y)) THEN RETURN NULL; END IF;
 RETURN (SELECT count(*) FROM generate_series(_from,_to,interval '1 day')g(d) WHERE wd ? extract(isodow FROM g.d)::int::text AND NOT EXISTS(SELECT 1 FROM public.holidays h WHERE h.day=g.d::date)); END $$;
CREATE OR REPLACE FUNCTION public.m6_daily_hours(_employee uuid,_day date) RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE emp public.employees;hrs numeric;wd jsonb; BEGIN
 SELECT * INTO emp FROM public.employees WHERE id=_employee;
 IF emp.id IS NULL OR _day<emp.hire_date OR (emp.termination_date IS NOT NULL AND _day>emp.termination_date) THEN RETURN 0; END IF;
 IF NOT public.decision_ok('m6.scheduled_hours') OR NOT EXISTS(SELECT 1 FROM public.holiday_years WHERE year=extract(year FROM _day)::int) THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.holidays WHERE day=_day) THEN RETURN 0; END IF;
 SELECT daily_hours,workdays INTO hrs,wd FROM public.employee_work_schedules WHERE employee_id=_employee AND starts_on<=_day AND (ends_on IS NULL OR ends_on>=_day) ORDER BY starts_on DESC LIMIT 1;
 IF NOT FOUND THEN hrs:=(public.decision_value('m6.scheduled_hours')->>'daily_hours')::numeric;wd:=public.decision_value('m6.scheduled_hours')->'workdays'; END IF;
 RETURN CASE WHEN wd ? extract(isodow FROM _day)::int::text THEN hrs ELSE 0 END;
END $$;
REVOKE ALL ON FUNCTION public.m6_daily_hours(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m6_daily_hours(uuid,date) TO service_role;
CREATE OR REPLACE FUNCTION public.m3_accrual_eligible(_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.employees e JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_employee AND public.decision_value('m3.accrual')->'eligible_contract_codes' ? c.code) $$;
REVOKE ALL ON FUNCTION public.m3_accrual_eligible(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m3_accrual_eligible(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.m3_approved_exception(_id uuid,_employee uuid,_resource text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.justified_exceptions x JOIN public.user_roles r ON r.user_id=x.decided_by AND r.role='rrhh' WHERE x.id=_id AND x.employee_id=_employee AND x.resource=_resource AND x.state IN ('aprobada','usada') AND x.decided_at IS NOT NULL AND (x.expires_on IS NULL OR x.expires_on>=CURRENT_DATE)) $$;
REVOKE ALL ON FUNCTION public.m3_approved_exception(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m3_approved_exception(uuid,uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.academic_vacation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE deficit numeric;BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('vac:'||NEW.employee_id::text));
 IF NEW.state<>'borrador' AND NOT public.m3_accrual_eligible(NEW.employee_id) THEN RAISE EXCEPTION 'Vínculo sin regla de vacaciones aplicable' USING ERRCODE='23514'; END IF;
 IF NEW.business_days IS DISTINCT FROM public.m3_business_days(NEW.starts_on,NEW.ends_on) THEN RAISE EXCEPTION 'Días hábiles incoherentes o año sin calendario' USING ERRCODE='23514'; END IF;
 IF NEW.seed_batch_id IS NULL AND NEW.state IN ('radicada','en_aprobacion','aprobada') THEN
  deficit:=NEW.business_days-(public.m3_balance_core(NEW.employee_id)->>'saldo')::numeric;
  IF TG_OP='INSERT' OR (TG_OP='UPDATE' AND NEW.state='aprobada' AND OLD.state<>'aprobada') THEN
   IF deficit>0 AND (deficit>COALESCE((public.decision_value('m3.advances')->>'max_days')::numeric,0) OR NOT public.m3_approved_exception(NEW.exception_id,NEW.employee_id,'m3.balance')) THEN RAISE EXCEPTION 'Anticipo requiere excepción RRHH y máximo 5 días' USING ERRCODE='23514'; END IF;
  END IF;
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.academic_vacation_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_vacation_guard BEFORE INSERT OR UPDATE ON public.vacation_requests FOR EACH ROW EXECUTE FUNCTION public.academic_vacation_guard();
CREATE OR REPLACE FUNCTION public.academic_vacation_movement_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r public.vacation_requests;bal numeric; ex uuid;enjoyed numeric;BEGIN
 IF NEW.kind='reconocido' AND NOT public.m3_accrual_eligible(NEW.employee_id) THEN RAISE EXCEPTION 'No reconocer vacaciones a vínculo sin regla aplicable' USING ERRCODE='23514'; END IF;
 IF NEW.seed_batch_id IS NOT NULL THEN RETURN NEW; END IF;
 IF NEW.kind='reserva' THEN
  SELECT * INTO r FROM public.vacation_requests WHERE id=NEW.request_id;bal:=(public.m3_balance_core(NEW.employee_id)->>'saldo')::numeric;
  IF NEW.days>bal AND (NEW.days-bal>COALESCE((public.decision_value('m3.advances')->>'max_days')::numeric,0) OR NOT public.m3_approved_exception(r.exception_id,NEW.employee_id,'m3.balance')) THEN RAISE EXCEPTION 'Anticipo fuera de autorización RRHH o máximo aprobado' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.kind='liberacion' AND NEW.reason='Liberación por cancelación' THEN
  SELECT * INTO r FROM public.vacation_requests WHERE id=NEW.request_id;
  IF public.m3_business_days(CURRENT_DATE+1,r.starts_on-1)<COALESCE((public.decision_value('m3.cancellation')->>'notice_days')::int,0) THEN
   SELECT x.id INTO ex FROM public.justified_exceptions x WHERE public.m3_approved_exception(x.id,NEW.employee_id,'m3.cancellation') AND x.state='aprobada' ORDER BY x.decided_at DESC LIMIT 1;
   IF ex IS NULL THEN RAISE EXCEPTION 'Cancelación requiere dos días hábiles o excepción RRHH' USING ERRCODE='23514'; END IF;
   UPDATE public.justified_exceptions SET state='usada' WHERE id=ex;
  END IF;
  enjoyed:=COALESCE(public.m3_business_days(r.starts_on,LEAST(r.ends_on,CURRENT_DATE)),0);
  IF enjoyed>0 THEN INSERT INTO public.vacation_movements(employee_id,kind,days,request_id,reason,actor_id) VALUES(NEW.employee_id,'disfrutado',enjoyed,NEW.request_id,'Días ya disfrutados antes de cancelación',NEW.actor_id); END IF;
  NEW.reason:='Conversión de reserva: días no disfrutados liberados, días transcurridos contabilizados';
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.academic_vacation_movement_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_vacation_movement_guard BEFORE INSERT ON public.vacation_movements FOR EACH ROW EXECUTE FUNCTION public.academic_vacation_movement_guard();
CREATE OR REPLACE FUNCTION public.m2_document_requirements(_employee uuid) RETURNS TABLE(code text,applicable boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH cfg AS (SELECT public.decision_value('m2.required_documents') v), codes AS (SELECT jsonb_array_elements_text(v->'catalog_codes') code FROM cfg UNION SELECT x->>'code' FROM cfg,jsonb_array_elements(v->'conditional')x)
 SELECT c.code,CASE WHEN c.code IN ('PENSION','EPS','ARL') THEN a.applicable ELSE true END FROM codes c LEFT JOIN public.document_applicability a ON a.employee_id=_employee AND a.catalog_code=c.code $$;
REVOKE ALL ON FUNCTION public.m2_document_requirements(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.m2_document_requirements(uuid) TO service_role;
INSERT INTO public.catalogs(kind,code,label,synthetic) SELECT 'expediente_type',v.code,v.label,false FROM (VALUES('IDENTIFICACION','Identificación'),('CONTRATO','Contrato'),('EPS','Afiliación EPS'),('PENSION','Afiliación pensión cuando aplique'),('ARL','Afiliación ARL'),('SOPORTE','Soporte administrativo sintético'))v(code,label) ON CONFLICT(kind,code) DO NOTHING;
INSERT INTO public.novelty_types(code,label,category,requires_support,health,counts_absence,active,created_by,protected,support_rule) SELECT x->>'code',x->>'label',x->>'category',x->>'support'='obligatorio',x->>'category'='incapacidad',public.decision_value('m6.absence_eligibility')->'included_codes' ? (x->>'code'),true,'a1fa0000-2026-4000-8000-000000000004',(x->>'protected')::boolean,x->>'support' FROM jsonb_array_elements(public.decision_value('m4.catalog_rules')->'types')x ON CONFLICT(code) DO NOTHING;
INSERT INTO public.competencies(code,label,description,created_by,seed_batch_id) SELECT x->>'code',x->>'label','Competencia académica autorizada 04/12/2026','a1fa0000-2026-4000-8000-000000000004','a1fa0000-2026-4000-8000-000000000004' FROM jsonb_array_elements(public.decision_value('m5.weights')->'weights')x ON CONFLICT(code) DO NOTHING;
CREATE TABLE public.salary_certificate_authorizations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),employee_id uuid NOT NULL REFERENCES public.employees(id),amount numeric NOT NULL CHECK(amount>0),currency text NOT NULL,valid_until date NOT NULL,evidence_reference text NOT NULL,authorized_by uuid NOT NULL REFERENCES public.profiles(id),created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.salary_certificate_authorizations TO service_role;
ALTER TABLE public.salary_certificate_authorizations ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.salary_certificate_authorizations IS 'Datos salariales verificados y autorización individual para certificado; nunca seed ni inferencia salarial.';
CREATE OR REPLACE FUNCTION public.m2_salary_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r jsonb;s public.salary_certificate_authorizations;BEGIN
 r:=public.m2_certificate_data(_employee);IF NOT COALESCE((r->>'ok')::boolean,false) THEN RETURN r;END IF;
 SELECT * INTO s FROM public.salary_certificate_authorizations a WHERE employee_id=_employee AND valid_until>=CURRENT_DATE AND EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=a.authorized_by AND ur.role='rrhh') ORDER BY created_at DESC LIMIT 1;
 IF s.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','La variante salarial requiere autorización individual y datos salariales válidos; no se fabrican valores.');END IF;
 PERFORM public.record_audit(auth.uid(),'certificate.salary','employees',_employee,'allowed');
 RETURN jsonb_set(jsonb_set(r,'{data}',r->'data'||jsonb_build_object('salario',s.amount,'moneda',s.currency)),'{template,body}',to_jsonb((r->'template'->>'body')||E'\n'||(r->'template'->'salary_variant'->>'body')));
END $$;
REVOKE ALL ON FUNCTION public.m2_salary_certificate_data(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.m2_salary_certificate_data(uuid) TO authenticated,service_role;