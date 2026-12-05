-- Focused regression checks using temporary records only; no Auth identities,
-- profiles, assignments or business records are created or changed.
DO $$
DECLARE employee uuid; rejected boolean;
BEGIN
 IF NOT public.academic_exception_active() THEN
  RAISE EXCEPTION 'Focused guard checks require the active academic exception';
 END IF;
 SELECT id INTO employee FROM public.employees WHERE synthetic AND status='activo' ORDER BY code LIMIT 1;
 IF employee IS NULL THEN RAISE EXCEPTION 'No synthetic fixture available'; END IF;
 CREATE TEMP TABLE qa_linked_employee(employee_id uuid) ON COMMIT DROP;
 CREATE TRIGGER qa_guard BEFORE INSERT ON qa_linked_employee FOR EACH ROW EXECUTE FUNCTION public.academic_related_employee_guard();
 -- A linked non-evaluation record must not resolve evaluator_employee_id.
 INSERT INTO qa_linked_employee VALUES(employee);
 IF (SELECT count(*) FROM qa_linked_employee)<>1 THEN RAISE EXCEPTION 'Linked record was not accepted'; END IF;
 INSERT INTO qa_linked_employee VALUES(NULL);
 IF (SELECT count(*) FROM qa_linked_employee)<>2 THEN RAISE EXCEPTION 'Unlinked record was not accepted'; END IF;
 rejected:=false;
 BEGIN
  INSERT INTO qa_linked_employee VALUES('00000000-0000-4000-8000-000000000000');
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'academic_synthetic_only' THEN RAISE; END IF;
  rejected:=true;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Unknown employee was accepted'; END IF;
 CREATE TEMP TABLE academic_evaluations(employee_id uuid,evaluator_employee_id uuid) ON COMMIT DROP;
 CREATE TRIGGER qa_guard BEFORE INSERT ON pg_temp.academic_evaluations FOR EACH ROW EXECUTE FUNCTION public.academic_related_employee_guard();
 INSERT INTO pg_temp.academic_evaluations VALUES(employee,employee);
 IF (SELECT count(*) FROM pg_temp.academic_evaluations)<>1 THEN RAISE EXCEPTION 'Synthetic evaluator was not accepted'; END IF;
 rejected:=false;
 BEGIN
  INSERT INTO pg_temp.academic_evaluations VALUES(employee,'00000000-0000-4000-8000-000000000000');
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'academic_synthetic_only' THEN RAISE; END IF;
  rejected:=true;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Unknown evaluator was accepted'; END IF;
END $$;