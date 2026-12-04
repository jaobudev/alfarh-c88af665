CREATE TABLE public.seed_batches(id uuid PRIMARY KEY, code text UNIQUE NOT NULL, authorization_reference text NOT NULL, fixed_cutoff date NOT NULL, status text NOT NULL DEFAULT 'preparado' CHECK(status IN ('preparado','alimentado','parcial')), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.seed_batches TO service_role;
ALTER TABLE public.seed_batches ENABLE ROW LEVEL SECURITY;
INSERT INTO public.seed_batches(id,code,authorization_reference,fixed_cutoff) VALUES('a1fa0000-2026-4000-8000-000000000004','ACADEMICO-20261204','Jair Otero, autorización administrativa expresa 04/12/2026 18:36 UTC; docs/DECISIONES-APROBADAS-2026-12-04.md','2026-12-04');
COMMENT ON TABLE public.seed_batches IS 'Procedencia administrativa real del seed autorizado; sus UUID NO son identidades Auth ni aprobadores humanos.';
WITH v(key,value) AS (VALUES
('m1.top_hierarchy_positions','{"position_codes":["GER-GRAL","DIRECTOR-SEDE"]}'::jsonb),
('m2.allowed_formats','{"extensions":["pdf","jpg","jpeg","png"],"mime_types":["application/pdf","image/jpeg","image/png"]}'::jsonb),
('m2.max_file_size','{"bytes":10485760}'::jsonb),
('m2.retention','{"years":10,"scope":"Referencia académica; revisión antes de producción","automatic_deletion":false}'::jsonb),
('m2.alert_recipients','{"roles":["rrhh","titular"]}'::jsonb),
('m2.alert_timezone','{"zone":"America/Bogota"}'::jsonb),
('m2.alert_calendar','{"cron":"0 12 * * *","local_time":"07:00","description":"Todos los días a las 07:00 hora de Colombia (12:00 UTC)"}'::jsonb),
('m2.alert_channels','{"channels":["interno","correo"]}'::jsonb),
('m2.certificate_template','{"title":"Certificado laboral académico","body":"Alfa S.A.S. certifica que {nombre}, identificado con {tipo_documento} {documento}, tiene vínculo de tipo {contrato}, desempeña el cargo {cargo}, con fecha de ingreso {fecha_ingreso} y estado {estado}.\nReferencia académica. No sustituye verificación empresarial.","signatory":"Recursos Humanos","academic":true,"salary_variant":{"optional":true,"requires_authorization":true,"requires_valid_salary":true,"body":"Salario autorizado y verificado: {salario} {moneda}."}}'::jsonb),
('m2.required_documents','{"catalog_codes":["IDENTIFICACION","CONTRATO","EPS","ARL"],"conditional":[{"code":"PENSION","condition":"cuando_aplique"},{"code":"EPS","condition":"segun_vinculo"},{"code":"ARL","condition":"segun_vinculo"}],"contractor_rule":"Soportes aplicables a su vínculo; no asumir prestaciones ni aplicabilidad"}'::jsonb),
('m3.calendar','{"workdays":["1","2","3","4","5"],"exclude_holidays":true}'::jsonb),
('m3.holidays','{"source":"Colombia, Ley 51 de 1983: festivos nacionales y traslados; Pascua gregoriana","years":[2025,2026,2027],"extensible":true}'::jsonb),
('m3.accrual','{"days_per_year":15,"days_per_complete_month":1.25,"proportional":true,"eligible_contract_codes":["INDEFINIDO","FIJO","OBRA_LABOR"],"automatic_expiry":false,"notes":"Proporcional al tiempo computable; sin asignación automática a contratistas ni aprendices sin regla aplicable; ajustes auditados"}'::jsonb),
('m3.advances','{"allowed":true,"max_days":5,"requires_rrhh_exception":true}'::jsonb),
('m3.cancellation','{"release":"dias_no_disfrutados","notice_days":2,"notice_business_days":true,"requires_exception_if_late":true}'::jsonb),
('m3.letter_template','{"title":"Carta formal de vacaciones — referencia académica","body":"Señor(a) {nombre}, documento {documento}:\nSu solicitud de vacaciones del {desde} al {hasta}, por {dias} días hábiles, ha sido aprobada el {aprobada}.\nDescargue el PDF para firma manual, carga privada y verificación por Recursos Humanos.","signatory":"Recursos Humanos / titular (firma manual)","academic":true,"manual_signature":true,"private_upload":true,"rrhh_verification":true}'::jsonb),
('m3.permissions_discount','{"discount":false,"rule":"No descontar permisos remunerados; únicamente ajustes excepcionales con fundamento documentado y autorización RRHH","exceptional_adjustments_only":true}'::jsonb),
('m4.catalog_rules','{"summary":"Catálogo aprobado para entorno académico; soporte cuando corresponda, incapacidades y licencias protegidas","types":[{"code":"PERMISO_REM","label":"Permiso remunerado","category":"remunerado","protected":false,"support":"cuando_corresponda"},{"code":"PERMISO_NO_REM","label":"Permiso no remunerado","category":"no_remunerado","protected":false,"support":"cuando_corresponda"},{"code":"INC_GENERAL","label":"Incapacidad por enfermedad general","category":"incapacidad","protected":true,"support":"obligatorio"},{"code":"INC_LABORAL","label":"Incapacidad por accidente laboral","category":"incapacidad","protected":true,"support":"obligatorio"},{"code":"LIC_MATERNIDAD","label":"Licencia de maternidad","category":"remunerado","protected":true,"support":"obligatorio"},{"code":"LIC_PATERNIDAD","label":"Licencia de paternidad","category":"remunerado","protected":true,"support":"obligatorio"},{"code":"LIC_LUTO","label":"Licencia por luto","category":"remunerado","protected":true,"support":"obligatorio"},{"code":"AUS_JUST","label":"Ausencia justificada","category":"ausencia","protected":false,"support":"cuando_corresponda"},{"code":"AUS_INJUST","label":"Ausencia injustificada","category":"ausencia","protected":false,"support":"cuando_corresponda"}]}'::jsonb),
('m4.overlap_rules','{"allow_overlap":false,"summary":"Bloquear duplicados y solapamientos incompatibles; solo excepciones justificadas, autorizadas y auditadas; no contabilizar horas dos veces","authorized_exceptions":true,"deduplicate_hours":true}'::jsonb),
('m5.scale','{"min":1,"max":5,"descriptors":["Deficiente","Por mejorar","Satisfactorio","Sobresaliente","Excelente"]}'::jsonb),
('m5.weights','{"weights":[{"code":"OBJETIVOS","label":"Cumplimiento de objetivos","weight":30},{"code":"CALIDAD","label":"Calidad del trabajo","weight":25},{"code":"TECNICOS","label":"Conocimientos técnicos","weight":20},{"code":"EQUIPO","label":"Trabajo en equipo","weight":15},{"code":"COMPROMISO","label":"Responsabilidad y compromiso","weight":10}]}'::jsonb),
('m6.scheduled_hours','{"weekly_hours":40,"daily_hours":8,"workdays":["1","2","3","4","5"],"exclude_holidays":true,"adjust_employment_dates":true,"individual_schedules":true,"basis":"Horas reales del periodo, no constante mensual"}'::jsonb),
('m6.absence_eligibility','{"included_codes":["INC_GENERAL","INC_LABORAL","AUS_JUST","AUS_INJUST","PERMISO_NO_REM"],"excluded":["vacaciones","festivos","descansos","licencias_programadas"],"separate_license_codes":["LIC_MATERNIDAD","LIC_PATERNIDAD","LIC_LUTO"],"scheduled_hours_only":true}'::jsonb),
('email.sender','{"enabled":false,"domain":null,"provider":null,"reason":"Correo externo deshabilitado hasta disponer de dominio y proveedor verificados; conservar bandeja y avisos internos"}'::jsonb)
), changed AS (UPDATE public.business_decisions d SET value=v.value,status='approved',approved_by='00000000-0000-0000-0000-000000000000',approved_at=now(),approver_label='Jair Otero',evidence_reference='Autorización individual Jair Otero 04/12/2026 18:36 UTC; docs/DECISIONES-APROBADAS-2026-12-04.md; entorno académico' FROM v WHERE d.key=v.key RETURNING d.*)
INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference,approver_label) SELECT key,value,approved_by,evidence_reference,approver_label FROM changed;
INSERT INTO public.positions(code,name,area_id,synthetic,top_hierarchy) SELECT v.code,v.label,a.id,true,true FROM (VALUES('GER-GRAL','Gerente General'),('DIRECTOR-SEDE','Director de sede')) v(code,label) CROSS JOIN (SELECT area_id id FROM public.employees WHERE code='ALFA-001') a ON CONFLICT(code) DO UPDATE SET top_hierarchy=true;
UPDATE public.employees e SET position_id=p.id,area_id=p.area_id,manager_employee_id=NULL,qa_hierarchy_root=false FROM public.positions p WHERE e.synthetic AND e.qa_hierarchy_root AND p.code=CASE WHEN e.code='ALFA-001' THEN 'GER-GRAL' ELSE 'DIRECTOR-SEDE' END;
UPDATE public.employees e SET contract_type_id=c.id FROM public.catalogs c WHERE e.synthetic AND e.code ~ '^ALFA-[0-9]{3}$' AND c.kind='contract' AND c.code=CASE WHEN right(e.code,3)::int%20=0 THEN 'PRESTACION_SERVICIOS' WHEN right(e.code,3)::int%20=19 THEN 'APRENDIZAJE' WHEN right(e.code,3)::int%10=8 THEN 'OBRA_LABOR' WHEN right(e.code,3)::int%5=0 THEN 'FIJO' ELSE 'INDEFINIDO' END;
CREATE TABLE public.document_applicability(employee_id uuid NOT NULL REFERENCES public.employees(id), catalog_code text NOT NULL, applicable boolean, evidence_reference text NOT NULL, seed_batch_id uuid REFERENCES public.seed_batches(id), PRIMARY KEY(employee_id,catalog_code));
GRANT ALL ON public.document_applicability TO service_role;
ALTER TABLE public.document_applicability ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.employee_work_schedules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),employee_id uuid NOT NULL REFERENCES public.employees(id),starts_on date NOT NULL,ends_on date,daily_hours numeric NOT NULL CHECK(daily_hours>0 AND daily_hours<=24),workdays jsonb NOT NULL,seed_batch_id uuid REFERENCES public.seed_batches(id),CHECK(ends_on IS NULL OR ends_on>=starts_on));
GRANT ALL ON public.employee_work_schedules TO service_role;
ALTER TABLE public.employee_work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ADD COLUMN source_reference text, ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.document_records ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.document_versions ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.vacation_requests ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.vacation_movements ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.vacation_history ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.novelty_types ADD COLUMN protected boolean NOT NULL DEFAULT false, ADD COLUMN support_rule text NOT NULL DEFAULT 'cuando_corresponda';
ALTER TABLE public.novelties ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.novelty_history ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.competencies ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.evaluation_cycles ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
ALTER TABLE public.cycle_history ADD COLUMN seed_batch_id uuid REFERENCES public.seed_batches(id);
CREATE TABLE public.academic_evaluations(id uuid PRIMARY KEY,cycle_id uuid NOT NULL REFERENCES public.evaluation_cycles(id),employee_id uuid NOT NULL REFERENCES public.employees(id),evaluator_employee_id uuid NOT NULL REFERENCES public.employees(id),result numeric,submitted_at timestamptz,seed_batch_id uuid NOT NULL REFERENCES public.seed_batches(id),UNIQUE(cycle_id,employee_id),CHECK(employee_id<>evaluator_employee_id));
GRANT ALL ON public.academic_evaluations TO service_role;
ALTER TABLE public.academic_evaluations ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.academic_evaluations IS 'Histórico sintético segregado; evaluador es ficha sintética, nunca identidad Auth ni aprobación humana.';
CREATE TABLE public.academic_evaluation_scores(evaluation_id uuid NOT NULL REFERENCES public.academic_evaluations(id),competency_id uuid NOT NULL REFERENCES public.competencies(id),score numeric NOT NULL CHECK(score BETWEEN 1 AND 5),PRIMARY KEY(evaluation_id,competency_id));
GRANT ALL ON public.academic_evaluation_scores TO service_role;
ALTER TABLE public.academic_evaluation_scores ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.academic_notifications(id uuid PRIMARY KEY,employee_id uuid NOT NULL REFERENCES public.employees(id),event_code text NOT NULL,resource_id uuid,seed_batch_id uuid NOT NULL REFERENCES public.seed_batches(id),created_at timestamptz NOT NULL);
GRANT ALL ON public.academic_notifications TO service_role;
ALTER TABLE public.academic_notifications ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.academic_notifications IS 'Avisos sintéticos por ficha sin perfiles Auth; no dispara correo ni simula entrega.';
CREATE OR REPLACE FUNCTION public.email_delivery_ready() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.decision_ok('email.sender') AND COALESCE((public.decision_value('email.sender')->>'enabled')::boolean,false) AND COALESCE(public.decision_value('email.sender')->>'domain','')<>'' AND COALESCE(public.decision_value('email.sender')->>'provider','')<>'' AND public.decision_ok('m2.alert_channels') AND public.decision_value('m2.alert_channels')->'channels' ? 'correo' $$;
REVOKE ALL ON FUNCTION public.email_delivery_ready() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.email_delivery_ready() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.enqueue_email_from_notification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.email_outbox(dedupe_key,recipient_id,event_code,resource_id,status) VALUES('notif:'||NEW.id,NEW.recipient_id,NEW.event_code,NEW.resource_id,CASE WHEN public.email_delivery_ready() THEN 'pendiente' ELSE 'retenido' END) ON CONFLICT(dedupe_key) DO NOTHING; RETURN NEW; END $$;
UPDATE public.scheduled_jobs SET enabled=false,required_decisions=ARRAY['m2.alert_calendar','m2.alert_timezone','m2.alert_recipients','security.activation_evidence'] WHERE code='m2.expiry_review';
UPDATE public.email_outbox SET status='retenido' WHERE status IN ('pendiente','fallido');