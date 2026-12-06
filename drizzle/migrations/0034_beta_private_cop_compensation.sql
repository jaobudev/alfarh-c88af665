CREATE TABLE public.employee_compensation(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),employee_id uuid NOT NULL REFERENCES public.employees(id),amount numeric(16,2) NOT NULL CHECK(amount>0),currency text NOT NULL DEFAULT 'COP' CHECK(currency='COP'),kind text NOT NULL CHECK(kind IN ('salario','honorarios','apoyo_aprendizaje')),starts_on date NOT NULL,ends_on date,CHECK(ends_on IS NULL OR ends_on>=starts_on),synthetic boolean NOT NULL DEFAULT false,seed_batch_id uuid REFERENCES public.seed_batches(id),created_by uuid,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(employee_id,starts_on));
GRANT ALL ON public.employee_compensation TO service_role;
ALTER TABLE public.employee_compensation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.employee_compensation FROM anon,authenticated;
CREATE INDEX compensation_employee_period ON public.employee_compensation(employee_id,starts_on DESC);
CREATE TABLE public.compensation_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,compensation_id uuid NOT NULL REFERENCES public.employee_compensation(id),employee_id uuid NOT NULL REFERENCES public.employees(id),before_value jsonb,after_value jsonb NOT NULL,actor_id uuid,recorded_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.compensation_history TO service_role;
ALTER TABLE public.compensation_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compensation_history FROM anon,authenticated;
CREATE TRIGGER compensation_history_immutable BEFORE UPDATE OR DELETE ON public.compensation_history FOR EACH ROW EXECUTE FUNCTION public.append_only();
CREATE OR REPLACE FUNCTION public.compensation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE emp public.employees; contract text; BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('compensation:'||NEW.employee_id::text,0));
 SELECT * INTO emp FROM public.employees WHERE id=NEW.employee_id;SELECT code INTO contract FROM public.catalogs WHERE id=emp.contract_type_id;
 IF NEW.starts_on<emp.hire_date OR (emp.termination_date IS NOT NULL AND (NEW.starts_on>emp.termination_date OR NEW.ends_on IS NULL OR NEW.ends_on>emp.termination_date)) THEN RAISE EXCEPTION 'compensation_employment_dates'; END IF;
 IF NEW.kind<>(CASE contract WHEN 'PRESTACION_SERVICIOS' THEN 'honorarios' WHEN 'APRENDIZAJE' THEN 'apoyo_aprendizaje' ELSE 'salario' END) THEN RAISE EXCEPTION 'compensation_contract_kind'; END IF;
 IF public.academic_exception_active() AND (NOT emp.synthetic OR NOT NEW.synthetic) THEN RAISE EXCEPTION 'synthetic_compensation_required'; END IF;
 IF EXISTS(SELECT 1 FROM public.employee_compensation WHERE employee_id=NEW.employee_id AND id<>NEW.id AND daterange(starts_on,ends_on,'[]')&&daterange(NEW.starts_on,NEW.ends_on,'[]')) THEN RAISE EXCEPTION 'compensation_period_overlap'; END IF;
 RETURN NEW;END $$;
CREATE TRIGGER compensation_validate BEFORE INSERT OR UPDATE ON public.employee_compensation FOR EACH ROW EXECUTE FUNCTION public.compensation_guard();
CREATE OR REPLACE FUNCTION public.compensation_record_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN INSERT INTO public.compensation_history(compensation_id,employee_id,before_value,after_value,actor_id) VALUES(NEW.id,NEW.employee_id,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE NULL END,to_jsonb(NEW),auth.uid());RETURN NEW;END $$;
CREATE TRIGGER compensation_record AFTER INSERT OR UPDATE ON public.employee_compensation FOR EACH ROW EXECUTE FUNCTION public.compensation_record_history();
-- Demonstration-only monthly references, not payroll, legal minima or verified employer salary evidence.
INSERT INTO public.employee_compensation(id,employee_id,amount,kind,starts_on,ends_on,synthetic,seed_batch_id)
SELECT md5('beta-compensation:'||e.id::text)::uuid,e.id,CASE WHEN c.code='APRENDIZAJE' THEN 2000000::numeric WHEN p.top_hierarchy OR e.qa_hierarchy_root THEN 8500000::numeric WHEN p.code~'(GER|DIR|COORD|JEFE)' THEN 5500000::numeric WHEN c.code='PRESTACION_SERVICIOS' THEN 3800000::numeric ELSE 2600000::numeric END+(abs(hashtextextended(p.code,0)%6)*150000)::numeric,CASE c.code WHEN 'PRESTACION_SERVICIOS' THEN 'honorarios' WHEN 'APRENDIZAJE' THEN 'apoyo_aprendizaje' ELSE 'salario' END,e.hire_date,e.termination_date,true,'a1fa0000-2026-4000-8000-000000000004'::uuid
FROM public.employees e JOIN public.catalogs c ON c.id=e.contract_type_id JOIN public.positions p ON p.id=e.position_id WHERE e.synthetic AND public.academic_exception_active() ON CONFLICT(employee_id,starts_on) DO NOTHING;
REVOKE ALL ON FUNCTION public.compensation_guard(),public.compensation_record_history() FROM PUBLIC,anon,authenticated;