-- M2–M6 y transversal: estructura, RPC autorizadas y decisiones pendientes sin valor.
INSERT INTO public.business_decisions(key,label,module) VALUES
 ('m2.required_documents','Tipos documentales obligatorios del expediente (integridad documental)','M2'),
 ('m2.alert_calendar','Calendario de ejecución de alertas de vencimiento','M2'),
 ('m2.alert_channels','Canales de alerta adicionales al interno','M2'),
 ('m3.holidays','Calendario de festivos aplicable','M3'),
 ('m4.overlap_rules','Reglas de solapamiento entre tipos de novedad','M4'),
 ('m6.absence_eligibility','Horas/tipos elegibles para ausentismo','M6')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.decision_ok(_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.business_decisions WHERE key=_key AND status='approved') $$;
CREATE OR REPLACE FUNCTION public.decision_value(_key text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT value FROM public.business_decisions WHERE key=_key AND status='approved' $$;
CREATE OR REPLACE FUNCTION public.acts_as(_role public.alfarh_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.access_ready() AND public.has_role(auth.uid(),_role) $$;
CREATE OR REPLACE FUNCTION public.my_employee() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT employee_id FROM public.profiles WHERE id=auth.uid() $$;
CREATE OR REPLACE FUNCTION public.manages(_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.acts_as('jefe') AND (EXISTS(SELECT 1 FROM public.assignments WHERE manager_user_id=auth.uid() AND employee_id=_employee AND starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>=CURRENT_DATE))
  OR EXISTS(SELECT 1 FROM public.employees e JOIN public.profiles pr ON pr.employee_id=e.manager_employee_id WHERE e.id=_employee AND pr.id=auth.uid())) $$;
CREATE OR REPLACE FUNCTION public.blocked(_key text) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT jsonb_build_object('ok',false,'error','Operación bloqueada: la decisión '||_key||' está pendiente de aprobación individual.','decision',_key) $$;
CREATE OR REPLACE FUNCTION public.denied(_actor uuid,_action text,_resource text,_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.record_audit(_actor,_action,_resource,_id,'denied'); RETURN jsonb_build_object('ok',false,'error','No tienes permiso para esta acción.'); END $$;

-- ===== Transversal =====
CREATE TABLE public.justified_exceptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), resource text NOT NULL CHECK(resource IN ('m3.balance','m3.overlap','m4.overlap','m6.detail')), employee_id uuid REFERENCES public.employees(id), justification text NOT NULL CHECK(length(justification) BETWEEN 20 AND 1000), requested_by uuid NOT NULL, state text NOT NULL DEFAULT 'solicitada' CHECK(state IN ('solicitada','aprobada','rechazada','usada')), decided_by uuid, decided_at timestamptz, decision_reason text, expires_on date, created_at timestamptz NOT NULL DEFAULT now(), CHECK(decided_by IS NULL OR decided_by<>requested_by));
GRANT ALL ON public.justified_exceptions TO service_role;
ALTER TABLE public.justified_exceptions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.defects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL CHECK(length(title) BETWEEN 5 AND 200), severity text NOT NULL CHECK(severity IN ('critica','alta','media','baja')), state text NOT NULL DEFAULT 'abierto' CHECK(state IN ('abierto','corregido','aceptado')), acceptance_reference text, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(state<>'aceptado' OR acceptance_reference IS NOT NULL));
GRANT ALL ON public.defects TO service_role;
ALTER TABLE public.defects ENABLE ROW LEVEL SECURITY;

-- ===== M2 =====
ALTER TABLE public.document_records ADD COLUMN title text, ADD COLUMN classification text NOT NULL DEFAULT 'confidencial' CHECK(classification IN ('interno','confidencial','restringido')), ADD COLUMN purpose text NOT NULL DEFAULT 'expediente' CHECK(purpose IN ('expediente','certificado','soporte_administrativo','desprendible','carta_vacaciones','soporte_novedad')), ADD COLUMN state text NOT NULL DEFAULT 'vigente' CHECK(state IN ('vigente','retirado')), ADD COLUMN created_by uuid;
ALTER TABLE public.document_versions ADD COLUMN original_name text, ADD COLUMN mime_type text, ADD COLUMN size_bytes bigint CHECK(size_bytes>0), ADD COLUMN sha256 text, ADD COLUMN upload_state text NOT NULL DEFAULT 'pendiente' CHECK(upload_state IN ('pendiente','cargado','fallido'));
CREATE TABLE public.document_alerts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), version_id uuid NOT NULL REFERENCES public.document_versions(id), milestone integer NOT NULL CHECK(milestone IN (30,15,7)), due_on date NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(version_id,milestone));
GRANT ALL ON public.document_alerts TO service_role;
ALTER TABLE public.document_alerts ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_alerts_version_idx ON public.document_alerts(version_id);
REVOKE SELECT ON public.document_records,public.document_versions FROM authenticated;

CREATE OR REPLACE FUNCTION public.m2_can_read_doc(_doc uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.document_records d WHERE d.id=_doc AND (public.acts_as('rrhh')
  OR (public.acts_as('empleado') AND d.employee_id=public.my_employee())
  OR (d.classification='interno' AND public.manages(d.employee_id)))) $$;

CREATE OR REPLACE FUNCTION public.m2_list_documents(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.can_read_employee(_employee) OR public.acts_as('direccion') THEN RETURN public.denied(auth.uid(),'document.list','document_records',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'document.list','document_records',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'type',c.label,'classification',d.classification,'purpose',d.purpose,'state',d.state,
   'versions',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',v.id,'version',v.version,'expiresOn',v.expires_on,'name',v.original_name,'size',v.size_bytes,'createdAt',v.created_at) ORDER BY v.version DESC),'[]') FROM public.document_versions v WHERE v.document_id=d.id AND v.upload_state='cargado')) ORDER BY d.created_at DESC)
  FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id WHERE d.employee_id=_employee AND public.m2_can_read_doc(d.id)),'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.m2_prepare_version(_employee uuid,_document uuid,_catalog uuid,_title text,_classification text,_purpose text,_name text,_mime text,_size bigint,_expires date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE fmt jsonb; mx jsonb; doc uuid:=_document; ver integer; vid uuid; path text; ext text:=lower(substring(_name from '\.([A-Za-z0-9]+)$'));
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.upload','document_versions',_document); END IF;
 IF NOT public.decision_ok('m2.allowed_formats') THEN RETURN public.blocked('m2.allowed_formats'); END IF;
 IF NOT public.decision_ok('m2.max_file_size') THEN RETURN public.blocked('m2.max_file_size'); END IF;
 fmt:=public.decision_value('m2.allowed_formats'); mx:=public.decision_value('m2.max_file_size');
 IF ext IS NULL OR ext IN ('exe','bat','cmd','com','msi','sh','js','vbs','ps1','jar','scr','dll','html','htm','svg') THEN RETURN jsonb_build_object('ok',false,'error','Extensión no permitida o ejecutable.'); END IF;
 IF NOT (fmt->'extensions') ? ext OR NOT (fmt->'mime_types') ? _mime THEN RETURN jsonb_build_object('ok',false,'error','Formato no autorizado por la política aprobada.'); END IF;
 IF _size<=0 OR _size>(mx->>'bytes')::bigint THEN RETURN jsonb_build_object('ok',false,'error','Tamaño fuera del límite aprobado.'); END IF;
 IF _expires IS NOT NULL AND _expires<CURRENT_DATE THEN RETURN jsonb_build_object('ok',false,'error','La fecha de vencimiento no puede estar en el pasado.'); END IF;
 IF doc IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee) OR NOT EXISTS(SELECT 1 FROM public.catalogs WHERE id=_catalog AND kind='document_type') THEN RETURN jsonb_build_object('ok',false,'error','Empleado o tipo documental inválido.'); END IF;
  INSERT INTO public.document_records(employee_id,catalog_id,title,classification,purpose,created_by) VALUES(_employee,_catalog,left(_title,160),_classification,_purpose,auth.uid()) RETURNING id INTO doc;
 ELSIF NOT EXISTS(SELECT 1 FROM public.document_records WHERE id=doc AND state='vigente') THEN RETURN jsonb_build_object('ok',false,'error','Documento inexistente o retirado.');
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext(doc::text));
 SELECT COALESCE(max(version),0)+1 INTO ver FROM public.document_versions WHERE document_id=doc;
 vid:=gen_random_uuid(); path:=(SELECT employee_id FROM public.document_records WHERE id=doc)::text||'/'||doc::text||'/'||vid::text||'.'||ext;
 INSERT INTO public.document_versions(id,document_id,version,storage_path,expires_on,uploaded_by,original_name,mime_type,size_bytes) VALUES(vid,doc,ver,path,_expires,auth.uid(),left(_name,200),_mime,_size);
 PERFORM public.record_audit(auth.uid(),'document.prepare','document_versions',vid,'changed');
 RETURN jsonb_build_object('ok',true,'versionId',vid,'path',path,'version',ver);
END $$;

CREATE OR REPLACE FUNCTION public.m2_finish_version(_version uuid,_sha text,_success boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.upload','document_versions',_version); END IF;
 UPDATE public.document_versions SET upload_state=CASE WHEN _success THEN 'cargado' ELSE 'fallido' END, sha256=_sha WHERE id=_version AND upload_state='pendiente' AND uploaded_by=auth.uid();
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Versión no encontrada.'); END IF;
 PERFORM public.record_audit(auth.uid(),CASE WHEN _success THEN 'document.upload' ELSE 'document.upload_failed' END,'document_versions',_version,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.m2_authorize_download(_version uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v record;
BEGIN
 SELECT dv.storage_path,dv.original_name,dv.mime_type,dv.document_id INTO v FROM public.document_versions dv WHERE dv.id=_version AND dv.upload_state='cargado';
 IF v IS NULL OR NOT public.m2_can_read_doc(v.document_id) THEN RETURN public.denied(auth.uid(),'document.download','document_versions',_version); END IF;
 PERFORM public.record_audit(auth.uid(),'document.download','document_versions',_version,'allowed');
 RETURN jsonb_build_object('ok',true,'path',v.storage_path,'name',v.original_name,'mime',v.mime_type);
END $$;

CREATE OR REPLACE FUNCTION public.m2_retire_document(_document uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.retire','document_records',_document); END IF;
 UPDATE public.document_records SET state='retirado' WHERE id=_document AND state='vigente';
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Documento no vigente.'); END IF;
 PERFORM public.record_audit(auth.uid(),'document.retire','document_records',_document,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

-- Alert generation core (service role job or RRHH). One alert per version and milestone (unique).
CREATE OR REPLACE FUNCTION public.m2_generate_alerts_core(_actor uuid,_today date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE created integer:=0; r record; roles jsonb;
BEGIN
 IF NOT public.decision_ok('m2.alert_timezone') THEN RETURN public.blocked('m2.alert_timezone'); END IF;
 IF NOT public.decision_ok('m2.alert_recipients') THEN RETURN public.blocked('m2.alert_recipients'); END IF;
 IF NOT public.decision_ok('m2.alert_calendar') THEN RETURN public.blocked('m2.alert_calendar'); END IF;
 roles:=COALESCE(public.decision_value('m2.alert_recipients')->'roles','[]');
 FOR r IN WITH latest AS (SELECT DISTINCT ON (v.document_id) v.* FROM public.document_versions v JOIN public.document_records d ON d.id=v.document_id WHERE d.state='vigente' AND v.upload_state='cargado' ORDER BY v.document_id,v.version DESC)
   SELECT l.id,m.ms,l.expires_on,d.employee_id FROM latest l JOIN public.document_records d ON d.id=l.document_id CROSS JOIN (VALUES(30),(15),(7)) m(ms)
   WHERE l.expires_on IS NOT NULL AND l.expires_on-_today BETWEEN 0 AND m.ms LOOP
  INSERT INTO public.document_alerts(version_id,milestone,due_on) VALUES(r.id,r.ms,r.expires_on) ON CONFLICT DO NOTHING;
  IF FOUND THEN created:=created+1;
   INSERT INTO public.notifications(recipient_id,event_code,resource_id)
    SELECT DISTINCT ur.user_id,'document.expiry_'||r.ms,r.id FROM public.user_roles ur WHERE roles ? ur.role::text
    UNION SELECT p.id,'document.expiry_'||r.ms,r.id FROM public.profiles p WHERE roles ? 'titular' AND p.employee_id=r.employee_id
   ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
 PERFORM public.record_audit(_actor,'document.alerts_run','document_alerts',NULL,'changed');
 RETURN jsonb_build_object('ok',true,'created',created);
END $$;
CREATE OR REPLACE FUNCTION public.m2_generate_alerts() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.alerts_run','document_alerts',NULL); END IF;
 RETURN public.m2_generate_alerts_core(auth.uid(),(now() AT TIME ZONE COALESCE(public.decision_value('m2.alert_timezone')->>'zone','UTC'))::date); END $$;
CREATE OR REPLACE FUNCTION public.m2_list_alerts() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'document.alerts_list','document_alerts',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',a.id,'milestone',a.milestone,'dueOn',a.due_on,'createdAt',a.created_at,'version',v.version,'title',d.title,'employee',e.code) ORDER BY a.created_at DESC) FROM public.document_alerts a JOIN public.document_versions v ON v.id=a.version_id JOIN public.document_records d ON d.id=v.document_id JOIN public.employees e ON e.id=d.employee_id),'[]')); END $$;

CREATE OR REPLACE FUNCTION public.m2_certificate_data(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb;
BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'certificate.generate','employees',_employee); END IF;
 IF NOT public.decision_ok('m2.certificate_template') THEN RETURN public.blocked('m2.certificate_template'); END IF;
 SELECT jsonb_build_object('nombre',e.display_name,'tipo_documento',e.document_type,'documento',e.document_number,'cargo',p.name,'fecha_ingreso',e.hire_date,'fecha_retiro',e.termination_date,'contrato',c.label,'estado',e.status,'sintetico',e.synthetic)
  INTO r FROM public.employees e LEFT JOIN public.positions p ON p.id=e.position_id LEFT JOIN public.catalogs c ON c.id=e.contract_type_id WHERE e.id=_employee;
 IF r IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Empleado no encontrado.'); END IF;
 PERFORM public.record_audit(auth.uid(),'certificate.generate','employees',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'data',r,'template',public.decision_value('m2.certificate_template'));
END $$;

-- ===== M3 =====
ALTER TABLE public.vacation_requests DROP CONSTRAINT IF EXISTS vacation_requests_state_check;
ALTER TABLE public.vacation_requests ADD CONSTRAINT vacation_requests_state_check CHECK(state IN ('borrador','radicada','en_aprobacion','aprobada','rechazada','cancelada','disfrutada'));
ALTER TABLE public.vacation_requests ADD COLUMN business_days numeric(6,2), ADD COLUMN reason text, ADD COLUMN created_by uuid, ADD COLUMN decided_by uuid, ADD COLUMN decided_at timestamptz, ADD COLUMN decision_reason text, ADD COLUMN exception_id uuid REFERENCES public.justified_exceptions(id), ADD COLUMN idempotency_key text UNIQUE, ADD COLUMN letter_generated_at timestamptz, ADD COLUMN signed_version_id uuid REFERENCES public.document_versions(id), ADD COLUMN signed_verified_by uuid, ADD COLUMN signed_verified_at timestamptz, ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
REVOKE SELECT ON public.vacation_requests FROM authenticated;
CREATE TABLE public.vacation_movements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL REFERENCES public.employees(id), kind text NOT NULL CHECK(kind IN ('reconocido','ajuste','disfrutado','compensado','reserva','liberacion')), days numeric(6,2) NOT NULL CHECK(days<>0 AND (kind='ajuste' OR days>0)), request_id uuid REFERENCES public.vacation_requests(id), reason text, actor_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.vacation_movements TO service_role; ALTER TABLE public.vacation_movements ENABLE ROW LEVEL SECURITY;
CREATE INDEX vacation_movements_employee_idx ON public.vacation_movements(employee_id); CREATE INDEX vacation_movements_request_idx ON public.vacation_movements(request_id);
CREATE UNIQUE INDEX vacation_one_reservation ON public.vacation_movements(request_id) WHERE kind='reserva';
CREATE UNIQUE INDEX vacation_one_release ON public.vacation_movements(request_id) WHERE kind='liberacion';
CREATE TABLE public.vacation_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL REFERENCES public.vacation_requests(id), from_state text, to_state text NOT NULL, actor_id uuid NOT NULL, reason text, recorded_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.vacation_history TO service_role; ALTER TABLE public.vacation_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX vacation_history_request_idx ON public.vacation_history(request_id);
CREATE TABLE public.holidays (day date PRIMARY KEY, label text NOT NULL, synthetic boolean NOT NULL DEFAULT false, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.holidays TO service_role; ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.append_only() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Registro histórico de solo anexión'; END $$;
CREATE TRIGGER vacation_movements_append_only BEFORE UPDATE OR DELETE ON public.vacation_movements FOR EACH ROW EXECUTE FUNCTION public.append_only();
CREATE TRIGGER vacation_history_append_only BEFORE UPDATE OR DELETE ON public.vacation_history FOR EACH ROW EXECUTE FUNCTION public.append_only();

CREATE OR REPLACE FUNCTION public.m3_balance_core(_employee uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('reconocidos',COALESCE(sum(days) FILTER (WHERE kind='reconocido'),0),'ajustes',COALESCE(sum(days) FILTER (WHERE kind='ajuste'),0),'disfrutados',COALESCE(sum(days) FILTER (WHERE kind='disfrutado'),0),'compensados',COALESCE(sum(days) FILTER (WHERE kind='compensado'),0),
  'reservados',COALESCE(sum(days) FILTER (WHERE kind='reserva'),0)-COALESCE(sum(days) FILTER (WHERE kind='liberacion'),0),
  'saldo',COALESCE(sum(CASE kind WHEN 'reconocido' THEN days WHEN 'ajuste' THEN days WHEN 'disfrutado' THEN -days WHEN 'compensado' THEN -days WHEN 'reserva' THEN -days WHEN 'liberacion' THEN days END),0))
 FROM public.vacation_movements WHERE employee_id=_employee $$;
CREATE OR REPLACE FUNCTION public.m3_business_days(_from date,_to date) RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE wd jsonb:=public.decision_value('m3.calendar')->'workdays';
BEGIN
 IF wd IS NULL OR NOT public.decision_ok('m3.holidays') THEN RETURN NULL; END IF;
 RETURN (SELECT count(*) FROM generate_series(_from,_to,interval '1 day') g(d) WHERE wd ? extract(isodow FROM g.d)::int::text AND NOT EXISTS(SELECT 1 FROM public.holidays h WHERE h.day=g.d::date));
END $$;
CREATE OR REPLACE FUNCTION public.m3_can_see(_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee()) OR public.manages(_employee) $$;

CREATE OR REPLACE FUNCTION public.m3_overview(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.m3_can_see(_employee) THEN RETURN public.denied(auth.uid(),'vacation.read','vacation_requests',_employee); END IF;
 PERFORM public.record_audit(auth.uid(),'vacation.read','vacation_requests',_employee,'allowed');
 RETURN jsonb_build_object('ok',true,'balance',public.m3_balance_core(_employee),
  'requests',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',r.id,'startsOn',r.starts_on,'endsOn',r.ends_on,'days',r.business_days,'state',r.state,'reason',r.reason,'decisionReason',r.decision_reason,'decidedAt',r.decided_at,'letter',r.letter_generated_at IS NOT NULL,'signed',r.signed_version_id IS NOT NULL,'verified',r.signed_verified_at IS NOT NULL,
     'history',(SELECT COALESCE(jsonb_agg(jsonb_build_object('from',h.from_state,'to',h.to_state,'at',h.recorded_at,'reason',h.reason) ORDER BY h.recorded_at),'[]') FROM public.vacation_history h WHERE h.request_id=r.id)) ORDER BY r.starts_on DESC) FROM public.vacation_requests r WHERE r.employee_id=_employee),'[]'),
  'movements',COALESCE((SELECT jsonb_agg(jsonb_build_object('kind',m.kind,'days',m.days,'reason',m.reason,'at',m.created_at) ORDER BY m.created_at DESC) FROM public.vacation_movements m WHERE m.employee_id=_employee),'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.m3_pending_approvals() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe')) THEN RETURN public.denied(auth.uid(),'vacation.queue','vacation_requests',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',r.id,'employeeId',e.id,'employee',e.display_name,'code',e.code,'startsOn',r.starts_on,'endsOn',r.ends_on,'days',r.business_days,'state',r.state) ORDER BY r.starts_on) FROM public.vacation_requests r JOIN public.employees e ON e.id=r.employee_id WHERE r.state IN ('radicada','en_aprobacion','aprobada') AND (public.acts_as('rrhh') OR public.manages(r.employee_id))),'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.m3_log(_req uuid,_from text,_to text,_reason text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ INSERT INTO public.vacation_history(request_id,from_state,to_state,actor_id,reason) VALUES(_req,_from,_to,auth.uid(),_reason) $$;

CREATE OR REPLACE FUNCTION public.m3_submit(_employee uuid,_from date,_to date,_reason text,_draft boolean,_idem text,_exception uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d numeric; bal numeric; rid uuid; ex public.justified_exceptions;
BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'vacation.submit','vacation_requests',_employee); END IF;
 SELECT id INTO rid FROM public.vacation_requests WHERE idempotency_key=_idem AND employee_id=_employee;
 IF rid IS NOT NULL THEN RETURN jsonb_build_object('ok',true,'id',rid,'replayed',true); END IF;
 IF _to<_from THEN RETURN jsonb_build_object('ok',false,'error','La fecha final no puede ser anterior a la inicial.'); END IF;
 IF NOT public.decision_ok('m3.calendar') THEN RETURN public.blocked('m3.calendar'); END IF;
 IF NOT public.decision_ok('m3.holidays') THEN RETURN public.blocked('m3.holidays'); END IF;
 IF NOT _draft AND NOT public.decision_ok('m3.accrual') THEN RETURN public.blocked('m3.accrual'); END IF;
 PERFORM pg_advisory_xact_lock(hashtext('vac:'||_employee::text));
 d:=public.m3_business_days(_from,_to);
 IF d IS NULL OR d=0 THEN RETURN jsonb_build_object('ok',false,'error','El periodo no contiene días hábiles.'); END IF;
 IF EXISTS(SELECT 1 FROM public.vacation_requests WHERE employee_id=_employee AND state NOT IN ('rechazada','cancelada','borrador') AND daterange(starts_on,ends_on,'[]') && daterange(_from,_to,'[]')) THEN
  IF _exception IS NULL THEN RETURN jsonb_build_object('ok',false,'error','El periodo se solapa con otra solicitud vigente.'); END IF;
 END IF;
 bal:=(public.m3_balance_core(_employee)->>'saldo')::numeric;
 IF _exception IS NOT NULL THEN SELECT * INTO ex FROM public.justified_exceptions WHERE id=_exception AND employee_id=_employee AND state='aprobada' AND resource IN ('m3.balance','m3.overlap') AND (expires_on IS NULL OR expires_on>=CURRENT_DATE);
  IF ex.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','La excepción indicada no está aprobada o no aplica.'); END IF; END IF;
 IF NOT _draft AND d>bal AND (ex.id IS NULL OR ex.resource<>'m3.balance') THEN RETURN jsonb_build_object('ok',false,'error','Saldo insuficiente: '||bal||' días disponibles, '||d||' solicitados.'); END IF;
 INSERT INTO public.vacation_requests(employee_id,starts_on,ends_on,state,business_days,reason,created_by,idempotency_key,exception_id) VALUES(_employee,_from,_to,CASE WHEN _draft THEN 'borrador' ELSE 'radicada' END,d,left(_reason,500),auth.uid(),_idem,ex.id) RETURNING id INTO rid;
 IF ex.id IS NOT NULL THEN UPDATE public.justified_exceptions SET state='usada' WHERE id=ex.id; END IF;
 PERFORM public.m3_log(rid,NULL,CASE WHEN _draft THEN 'borrador' ELSE 'radicada' END,NULL);
 INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT DISTINCT a.manager_user_id,'vacation.submitted',rid FROM public.assignments a WHERE a.employee_id=_employee AND NOT _draft ON CONFLICT DO NOTHING;
 PERFORM public.record_audit(auth.uid(),'vacation.submit','vacation_requests',rid,'changed');
 RETURN jsonb_build_object('ok',true,'id',rid,'days',d);
END $$;

CREATE OR REPLACE FUNCTION public.m3_transition(_id uuid,_action text,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.vacation_requests; bal numeric; nxt text; owner_profile uuid;
BEGIN
 SELECT * INTO r FROM public.vacation_requests WHERE id=_id FOR UPDATE;
 IF r.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Solicitud no encontrada.'); END IF;
 PERFORM pg_advisory_xact_lock(hashtext('vac:'||r.employee_id::text));
 SELECT id INTO owner_profile FROM public.profiles WHERE employee_id=r.employee_id LIMIT 1;
 IF _action IN ('aprobar','rechazar','en_aprobacion') THEN
  IF NOT (public.acts_as('rrhh') OR public.manages(r.employee_id)) OR r.employee_id=public.my_employee() THEN RETURN public.denied(auth.uid(),'vacation.decide','vacation_requests',_id); END IF;
  IF _action='en_aprobacion' THEN IF r.state<>'radicada' THEN RETURN jsonb_build_object('ok',false,'error','Transición no permitida.'); END IF; nxt:='en_aprobacion';
  ELSE
   IF r.state NOT IN ('radicada','en_aprobacion') THEN RETURN jsonb_build_object('ok',false,'error','La solicitud ya fue decidida.'); END IF;
   IF _reason IS NULL OR length(trim(_reason))<5 THEN RETURN jsonb_build_object('ok',false,'error','Indica el motivo de la decisión.'); END IF;
   IF _action='aprobar' THEN
    bal:=(public.m3_balance_core(r.employee_id)->>'saldo')::numeric;
    IF r.business_days>bal AND NOT EXISTS(SELECT 1 FROM public.justified_exceptions WHERE id=r.exception_id AND resource='m3.balance') THEN RETURN jsonb_build_object('ok',false,'error','Saldo insuficiente al aprobar.'); END IF;
    IF EXISTS(SELECT 1 FROM public.vacation_requests WHERE employee_id=r.employee_id AND id<>r.id AND state IN ('aprobada','disfrutada') AND daterange(starts_on,ends_on,'[]') && daterange(r.starts_on,r.ends_on,'[]')) AND r.exception_id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Solapa con una solicitud aprobada.'); END IF;
    INSERT INTO public.vacation_movements(employee_id,kind,days,request_id,reason,actor_id) VALUES(r.employee_id,'reserva',r.business_days,r.id,'Reserva por aprobación',auth.uid()) ON CONFLICT DO NOTHING;
    nxt:='aprobada';
   ELSE nxt:='rechazada'; END IF;
  END IF;
  UPDATE public.vacation_requests SET state=nxt,decided_by=auth.uid(),decided_at=now(),decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='radicar' THEN
  IF NOT (public.acts_as('rrhh') OR r.employee_id=public.my_employee()) OR r.state<>'borrador' THEN RETURN jsonb_build_object('ok',false,'error','Transición no permitida.'); END IF;
  IF NOT public.decision_ok('m3.accrual') THEN RETURN public.blocked('m3.accrual'); END IF;
  IF r.business_days>(public.m3_balance_core(r.employee_id)->>'saldo')::numeric THEN RETURN jsonb_build_object('ok',false,'error','Saldo insuficiente.'); END IF;
  nxt:='radicada'; UPDATE public.vacation_requests SET state=nxt,updated_at=now() WHERE id=_id;
 ELSIF _action='cancelar' THEN
  IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND r.employee_id=public.my_employee())) THEN RETURN public.denied(auth.uid(),'vacation.cancel','vacation_requests',_id); END IF;
  IF r.state IN ('rechazada','cancelada','disfrutada') THEN RETURN jsonb_build_object('ok',false,'error','La solicitud no se puede cancelar.'); END IF;
  IF r.state='aprobada' THEN
   IF NOT public.decision_ok('m3.cancellation') THEN RETURN public.blocked('m3.cancellation'); END IF;
   INSERT INTO public.vacation_movements(employee_id,kind,days,request_id,reason,actor_id) VALUES(r.employee_id,'liberacion',r.business_days,r.id,'Liberación por cancelación',auth.uid()) ON CONFLICT DO NOTHING;
  END IF;
  nxt:='cancelada'; UPDATE public.vacation_requests SET state=nxt,decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='disfrutar' THEN
  IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.enjoy','vacation_requests',_id); END IF;
  IF r.state<>'aprobada' OR r.starts_on>CURRENT_DATE THEN RETURN jsonb_build_object('ok',false,'error','Solo se registra disfrute de solicitudes aprobadas ya iniciadas.'); END IF;
  INSERT INTO public.vacation_movements(employee_id,kind,days,request_id,reason,actor_id) VALUES(r.employee_id,'liberacion',r.business_days,r.id,'Conversión de reserva a disfrute',auth.uid()),(r.employee_id,'disfrutado',r.business_days,r.id,'Disfrute registrado',auth.uid());
  nxt:='disfrutada'; UPDATE public.vacation_requests SET state=nxt,updated_at=now() WHERE id=_id;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 PERFORM public.m3_log(_id,r.state,nxt,_reason);
 IF owner_profile IS NOT NULL THEN INSERT INTO public.notifications(recipient_id,event_code,resource_id) VALUES(owner_profile,'vacation.'||nxt,_id) ON CONFLICT DO NOTHING; END IF;
 PERFORM public.record_audit(auth.uid(),'vacation.'||_action,'vacation_requests',_id,'changed');
 RETURN jsonb_build_object('ok',true,'state',nxt);
END $$;

CREATE OR REPLACE FUNCTION public.m3_record_movement(_employee uuid,_kind text,_days numeric,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.movement','vacation_movements',_employee); END IF;
 IF _kind NOT IN ('reconocido','ajuste','compensado') THEN RETURN jsonb_build_object('ok',false,'error','Tipo de movimiento no permitido manualmente.'); END IF;
 IF _kind='reconocido' AND NOT public.decision_ok('m3.accrual') THEN RETURN public.blocked('m3.accrual'); END IF;
 IF _reason IS NULL OR length(trim(_reason))<10 THEN RETURN jsonb_build_object('ok',false,'error','El motivo es obligatorio (mínimo 10 caracteres).'); END IF;
 PERFORM pg_advisory_xact_lock(hashtext('vac:'||_employee::text));
 IF _kind='compensado' AND _days>(public.m3_balance_core(_employee)->>'saldo')::numeric THEN RETURN jsonb_build_object('ok',false,'error','La compensación supera el saldo.'); END IF;
 INSERT INTO public.vacation_movements(employee_id,kind,days,reason,actor_id) VALUES(_employee,_kind,_days,left(_reason,500),auth.uid());
 PERFORM public.record_audit(auth.uid(),'vacation.movement','vacation_movements',_employee,'changed');
 RETURN jsonb_build_object('ok',true,'balance',public.m3_balance_core(_employee));
END $$;

CREATE OR REPLACE FUNCTION public.m3_letter_data(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; emp uuid;
BEGIN
 SELECT employee_id INTO emp FROM public.vacation_requests WHERE id=_id AND state IN ('aprobada','disfrutada');
 IF emp IS NULL OR NOT public.m3_can_see(emp) THEN RETURN public.denied(auth.uid(),'vacation.letter','vacation_requests',_id); END IF;
 IF NOT public.decision_ok('m3.letter_template') THEN RETURN public.blocked('m3.letter_template'); END IF;
 SELECT jsonb_build_object('nombre',e.display_name,'documento',e.document_number,'desde',v.starts_on,'hasta',v.ends_on,'dias',v.business_days,'aprobada',v.decided_at,'sintetico',e.synthetic) INTO r FROM public.vacation_requests v JOIN public.employees e ON e.id=v.employee_id WHERE v.id=_id;
 UPDATE public.vacation_requests SET letter_generated_at=COALESCE(letter_generated_at,now()) WHERE id=_id;
 PERFORM public.record_audit(auth.uid(),'vacation.letter','vacation_requests',_id,'allowed');
 RETURN jsonb_build_object('ok',true,'data',r,'template',public.decision_value('m3.letter_template'));
END $$;

CREATE OR REPLACE FUNCTION public.m3_signed(_id uuid,_version uuid,_verify boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.signed','vacation_requests',_id); END IF;
 IF _verify THEN
  UPDATE public.vacation_requests SET signed_verified_by=auth.uid(),signed_verified_at=now() WHERE id=_id AND signed_version_id IS NOT NULL AND signed_verified_at IS NULL;
 ELSE
  UPDATE public.vacation_requests v SET signed_version_id=_version WHERE v.id=_id AND v.letter_generated_at IS NOT NULL AND EXISTS(SELECT 1 FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id WHERE dv.id=_version AND dv.upload_state='cargado' AND d.employee_id=v.employee_id AND d.purpose='carta_vacaciones');
 END IF;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No se pudo registrar: verifica carta generada y documento firmado cargado.'); END IF;
 PERFORM public.record_audit(auth.uid(),CASE WHEN _verify THEN 'vacation.signed_verified' ELSE 'vacation.signed_attached' END,'vacation_requests',_id,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.m3_save_holiday(_day date,_label text,_remove boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'calendar.write','holidays',NULL); END IF;
 IF _remove THEN DELETE FROM public.holidays WHERE day=_day; ELSE INSERT INTO public.holidays(day,label,created_by) VALUES(_day,left(_label,120),auth.uid()) ON CONFLICT (day) DO UPDATE SET label=EXCLUDED.label; END IF;
 PERFORM public.record_audit(auth.uid(),'calendar.write','holidays',NULL,'changed');
 RETURN jsonb_build_object('ok',true,'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('day',day,'label',label) ORDER BY day),'[]') FROM public.holidays));
END $$;

-- ===== M4 =====
COMMENT ON TABLE public.novelty_requests IS 'DEPRECATED: replaced by public.novelties (Phase M4).';
CREATE TABLE public.novelty_types (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE CHECK(code ~ '^[A-Z0-9_-]{2,30}$'), label text NOT NULL, category text NOT NULL CHECK(category IN ('remunerado','no_remunerado','ausencia','incapacidad')), requires_support boolean NOT NULL DEFAULT false, health boolean NOT NULL DEFAULT false, required_fields jsonb NOT NULL DEFAULT '[]', counts_absence boolean NOT NULL DEFAULT true, active boolean NOT NULL DEFAULT false, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK(category<>'incapacidad' OR health));
GRANT ALL ON public.novelty_types TO service_role; ALTER TABLE public.novelty_types ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.novelties (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL REFERENCES public.employees(id), type_id uuid NOT NULL REFERENCES public.novelty_types(id), starts_on date NOT NULL, ends_on date NOT NULL, hours numeric(7,2) NOT NULL CHECK(hours>0), state text NOT NULL CHECK(state IN ('borrador','radicada','en_aprobacion','aprobada','rechazada','cancelada')), details jsonb NOT NULL DEFAULT '{}', support_version_id uuid REFERENCES public.document_versions(id), exception_id uuid REFERENCES public.justified_exceptions(id), idempotency_key text UNIQUE, created_by uuid NOT NULL, decided_by uuid, decided_at timestamptz, decision_reason text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_on>=starts_on));
GRANT ALL ON public.novelties TO service_role; ALTER TABLE public.novelties ENABLE ROW LEVEL SECURITY;
CREATE INDEX novelties_employee_idx ON public.novelties(employee_id,starts_on); CREATE INDEX novelties_type_idx ON public.novelties(type_id);
CREATE TABLE public.novelty_health (novelty_id uuid PRIMARY KEY REFERENCES public.novelties(id), certificate_reference text NOT NULL CHECK(length(certificate_reference) BETWEEN 3 AND 80), issuer text NOT NULL CHECK(length(issuer) BETWEEN 2 AND 120), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.novelty_health TO service_role; ALTER TABLE public.novelty_health ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.novelty_health IS 'Segregado: referencia administrativa de incapacidad, sin diagnóstico ni contenido clínico; solo RRHH.';
CREATE TABLE public.novelty_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), novelty_id uuid NOT NULL REFERENCES public.novelties(id), action text NOT NULL, from_state text, to_state text, changed_fields text[] NOT NULL DEFAULT '{}', actor_id uuid NOT NULL, reason text, recorded_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.novelty_history TO service_role; ALTER TABLE public.novelty_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX novelty_history_idx ON public.novelty_history(novelty_id);
CREATE TRIGGER novelty_history_append_only BEFORE UPDATE OR DELETE ON public.novelty_history FOR EACH ROW EXECUTE FUNCTION public.append_only();

CREATE OR REPLACE FUNCTION public.m4_types() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'novelty.types','novelty_types',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'rulesApproved',public.decision_ok('m4.catalog_rules'),'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'code',code,'label',label,'category',category,'requiresSupport',requires_support,'health',health,'requiredFields',required_fields,'countsAbsence',counts_absence,'active',active) ORDER BY label) FROM public.novelty_types WHERE active OR public.acts_as('rrhh')),'[]')); END $$;
CREATE OR REPLACE FUNCTION public.m4_save_type(_id uuid,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tid uuid:=_id; act boolean:=COALESCE((_d->>'active')::boolean,false);
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'novelty.type_write','novelty_types',_id); END IF;
 IF act AND NOT public.decision_ok('m4.catalog_rules') THEN RETURN public.blocked('m4.catalog_rules'); END IF;
 IF tid IS NULL THEN INSERT INTO public.novelty_types(code,label,category,requires_support,health,required_fields,counts_absence,active,created_by) VALUES(upper(_d->>'code'),_d->>'label',_d->>'category',COALESCE((_d->>'requiresSupport')::boolean,false),COALESCE((_d->>'health')::boolean,false) OR _d->>'category'='incapacidad',COALESCE(_d->'requiredFields','[]'),COALESCE((_d->>'countsAbsence')::boolean,true),act,auth.uid()) RETURNING id INTO tid;
 ELSE UPDATE public.novelty_types SET label=_d->>'label',requires_support=COALESCE((_d->>'requiresSupport')::boolean,false),required_fields=COALESCE(_d->'requiredFields','[]'),counts_absence=COALESCE((_d->>'countsAbsence')::boolean,true),active=act WHERE id=tid; END IF;
 PERFORM public.record_audit(auth.uid(),'novelty.type_write','novelty_types',tid,'changed');
 RETURN jsonb_build_object('ok',true,'id',tid);
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','Código de tipo duplicado.'); WHEN check_violation OR not_null_violation THEN RETURN jsonb_build_object('ok',false,'error','Datos del tipo inválidos.');
END $$;

CREATE OR REPLACE FUNCTION public.m4_submit(_employee uuid,_type uuid,_from date,_to date,_hours numeric,_details jsonb,_health jsonb,_idem text,_exception uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.novelty_types; nid uuid; f text;
BEGIN
 IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND _employee=public.my_employee())) THEN RETURN public.denied(auth.uid(),'novelty.submit','novelties',_employee); END IF;
 SELECT id INTO nid FROM public.novelties WHERE idempotency_key=_idem AND employee_id=_employee; IF nid IS NOT NULL THEN RETURN jsonb_build_object('ok',true,'id',nid,'replayed',true); END IF;
 IF NOT public.decision_ok('m4.catalog_rules') THEN RETURN public.blocked('m4.catalog_rules'); END IF;
 IF NOT public.decision_ok('m4.overlap_rules') THEN RETURN public.blocked('m4.overlap_rules'); END IF;
 SELECT * INTO t FROM public.novelty_types WHERE id=_type AND active; IF t.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Tipo de novedad inactivo o inexistente.'); END IF;
 IF _to<_from OR _hours IS NULL OR _hours<=0 THEN RETURN jsonb_build_object('ok',false,'error','Fechas u horas inválidas.'); END IF;
 FOR f IN SELECT jsonb_array_elements_text(t.required_fields) LOOP IF COALESCE(trim(_details->>f),'')='' THEN RETURN jsonb_build_object('ok',false,'error','Campo obligatorio faltante: '||f); END IF; END LOOP;
 IF t.health AND (_health IS NULL OR COALESCE(_health->>'certificateReference','')='' OR COALESCE(_health->>'issuer','')='') THEN RETURN jsonb_build_object('ok',false,'error','La referencia administrativa de incapacidad es obligatoria.'); END IF;
 PERFORM pg_advisory_xact_lock(hashtext('nov:'||_employee::text));
 IF EXISTS(SELECT 1 FROM public.novelties WHERE employee_id=_employee AND type_id=_type AND starts_on=_from AND ends_on=_to AND state NOT IN ('rechazada','cancelada')) THEN RETURN jsonb_build_object('ok',false,'error','Novedad duplicada para la misma persona, tipo y periodo.'); END IF;
 IF EXISTS(SELECT 1 FROM public.novelties WHERE employee_id=_employee AND state NOT IN ('rechazada','cancelada') AND daterange(starts_on,ends_on,'[]') && daterange(_from,_to,'[]'))
  AND NOT EXISTS(SELECT 1 FROM public.justified_exceptions WHERE id=_exception AND employee_id=_employee AND resource='m4.overlap' AND state='aprobada') THEN RETURN jsonb_build_object('ok',false,'error','El periodo se solapa con otra novedad vigente.'); END IF;
 INSERT INTO public.novelties(employee_id,type_id,starts_on,ends_on,hours,state,details,idempotency_key,exception_id,created_by) VALUES(_employee,_type,_from,_to,_hours,'radicada',COALESCE(_details,'{}'),_idem,_exception,auth.uid()) RETURNING id INTO nid;
 IF _exception IS NOT NULL THEN UPDATE public.justified_exceptions SET state='usada' WHERE id=_exception AND state='aprobada'; END IF;
 IF t.health THEN INSERT INTO public.novelty_health(novelty_id,certificate_reference,issuer) VALUES(nid,_health->>'certificateReference',_health->>'issuer'); END IF;
 INSERT INTO public.novelty_history(novelty_id,action,to_state,actor_id) VALUES(nid,'radicar','radicada',auth.uid());
 PERFORM public.record_audit(auth.uid(),'novelty.submit','novelties',nid,'changed');
 RETURN jsonb_build_object('ok',true,'id',nid);
END $$;

CREATE OR REPLACE FUNCTION public.m4_transition(_id uuid,_action text,_reason text,_changes jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n public.novelties; nxt text; fields text[]:='{}';
BEGIN
 SELECT * INTO n FROM public.novelties WHERE id=_id FOR UPDATE; IF n.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Novedad no encontrada.'); END IF;
 IF _action IN ('aprobar','rechazar','en_aprobacion') THEN
  IF NOT (public.acts_as('rrhh') OR public.manages(n.employee_id)) OR n.employee_id=public.my_employee() THEN RETURN public.denied(auth.uid(),'novelty.decide','novelties',_id); END IF;
  IF n.state NOT IN ('radicada','en_aprobacion') THEN RETURN jsonb_build_object('ok',false,'error','Transición no permitida.'); END IF;
  IF _action<>'en_aprobacion' AND (_reason IS NULL OR length(trim(_reason))<5) THEN RETURN jsonb_build_object('ok',false,'error','Indica el motivo de la decisión.'); END IF;
  IF _action='aprobar' AND EXISTS(SELECT 1 FROM public.novelty_types WHERE id=n.type_id AND requires_support) AND n.support_version_id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Falta el soporte obligatorio.'); END IF;
  nxt:=CASE _action WHEN 'aprobar' THEN 'aprobada' WHEN 'rechazar' THEN 'rechazada' ELSE 'en_aprobacion' END;
  UPDATE public.novelties SET state=nxt,decided_by=CASE WHEN nxt<>'en_aprobacion' THEN auth.uid() END,decided_at=CASE WHEN nxt<>'en_aprobacion' THEN now() END,decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='cancelar' THEN
  IF NOT (public.acts_as('rrhh') OR (public.acts_as('empleado') AND n.employee_id=public.my_employee() AND n.state IN ('borrador','radicada'))) THEN RETURN public.denied(auth.uid(),'novelty.cancel','novelties',_id); END IF;
  IF n.state IN ('cancelada','rechazada') THEN RETURN jsonb_build_object('ok',false,'error','No se puede cancelar.'); END IF;
  nxt:='cancelada'; UPDATE public.novelties SET state=nxt,decision_reason=_reason,updated_at=now() WHERE id=_id;
 ELSIF _action='corregir' THEN
  IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'novelty.correct','novelties',_id); END IF;
  IF _reason IS NULL OR length(trim(_reason))<10 THEN RETURN jsonb_build_object('ok',false,'error','La corrección requiere motivo (mínimo 10 caracteres).'); END IF;
  IF _changes ? 'hours' THEN fields:=fields||'hours'::text; END IF; IF _changes ? 'startsOn' THEN fields:=fields||'starts_on'::text; END IF; IF _changes ? 'endsOn' THEN fields:=fields||'ends_on'::text; END IF; IF _changes ? 'supportVersionId' THEN fields:=fields||'support_version_id'::text; END IF;
  UPDATE public.novelties SET hours=COALESCE((_changes->>'hours')::numeric,hours),starts_on=COALESCE((_changes->>'startsOn')::date,starts_on),ends_on=COALESCE((_changes->>'endsOn')::date,ends_on),support_version_id=COALESCE((_changes->>'supportVersionId')::uuid,support_version_id),updated_at=now() WHERE id=_id;
  nxt:=n.state;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 INSERT INTO public.novelty_history(novelty_id,action,from_state,to_state,changed_fields,actor_id,reason) VALUES(_id,_action,n.state,nxt,fields,auth.uid(),_reason);
 INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT id,'novelty.'||nxt,_id FROM public.profiles WHERE employee_id=n.employee_id AND _action<>'corregir' ON CONFLICT DO NOTHING;
 PERFORM public.record_audit(auth.uid(),'novelty.'||_action,'novelties',_id,'changed');
 RETURN jsonb_build_object('ok',true,'state',nxt);
EXCEPTION WHEN check_violation THEN RETURN jsonb_build_object('ok',false,'error','Corrección inválida.');
END $$;

CREATE OR REPLACE FUNCTION public.m4_list(_employee uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _employee IS NULL THEN IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe')) THEN RETURN public.denied(auth.uid(),'novelty.list','novelties',NULL); END IF;
 ELSIF NOT public.m3_can_see(_employee) THEN RETURN public.denied(auth.uid(),'novelty.list','novelties',_employee); END IF;
 RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',n.id,'employee',e.display_name,'code',e.code,'type',t.label,'category',t.category,'startsOn',n.starts_on,'endsOn',n.ends_on,'hours',n.hours,'state',n.state,'hasSupport',n.support_version_id IS NOT NULL,
   'health',CASE WHEN public.acts_as('rrhh') THEN (SELECT jsonb_build_object('reference',h.certificate_reference,'issuer',h.issuer) FROM public.novelty_health h WHERE h.novelty_id=n.id) END,
   'history',(SELECT COALESCE(jsonb_agg(jsonb_build_object('action',h.action,'to',h.to_state,'fields',h.changed_fields,'reason',h.reason,'at',h.recorded_at) ORDER BY h.recorded_at),'[]') FROM public.novelty_history h WHERE h.novelty_id=n.id)) ORDER BY n.starts_on DESC)
  FROM public.novelties n JOIN public.employees e ON e.id=n.employee_id JOIN public.novelty_types t ON t.id=n.type_id
  WHERE (_employee IS NULL AND (public.acts_as('rrhh') OR public.manages(n.employee_id))) OR n.employee_id=_employee),'[]'));
END $$;

-- ===== M5 =====
CREATE TABLE public.competencies (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, label text NOT NULL, description text, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.competencies TO service_role; ALTER TABLE public.competencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_cycles ADD COLUMN state text NOT NULL DEFAULT 'borrador' CHECK(state IN ('borrador','activo','cerrado')), ADD COLUMN published_at timestamptz, ADD COLUMN created_by uuid, ADD COLUMN scale jsonb;
CREATE TABLE public.cycle_competencies (cycle_id uuid NOT NULL REFERENCES public.evaluation_cycles(id), competency_id uuid NOT NULL REFERENCES public.competencies(id), weight numeric(5,2) NOT NULL CHECK(weight>0 AND weight<=100), PRIMARY KEY(cycle_id,competency_id));
GRANT ALL ON public.cycle_competencies TO service_role; ALTER TABLE public.cycle_competencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ADD COLUMN submitted_at timestamptz;
CREATE TABLE public.evaluation_scores (evaluation_id uuid NOT NULL REFERENCES public.evaluations(id), competency_id uuid NOT NULL REFERENCES public.competencies(id), score numeric(6,2) NOT NULL, PRIMARY KEY(evaluation_id,competency_id));
GRANT ALL ON public.evaluation_scores TO service_role; ALTER TABLE public.evaluation_scores ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.cycle_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cycle_id uuid NOT NULL REFERENCES public.evaluation_cycles(id), action text NOT NULL, reason text, actor_id uuid NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.cycle_history TO service_role; ALTER TABLE public.cycle_history ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER cycle_history_append_only BEFORE UPDATE OR DELETE ON public.cycle_history FOR EACH ROW EXECUTE FUNCTION public.append_only();
REVOKE SELECT ON public.evaluations,public.evaluation_cycles FROM authenticated;

CREATE OR REPLACE FUNCTION public.m5_overview() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid:=public.my_employee();
BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('empleado') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'evaluation.read','evaluations',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'decisions',jsonb_build_object('scale',public.decision_ok('m5.scale'),'weights',public.decision_ok('m5.weights')),
  'competencies',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'code',code,'label',label) ORDER BY code),'[]') FROM public.competencies) END,
  'cycles',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'startsOn',c.starts_on,'endsOn',c.ends_on,'state',c.state,'publishedAt',c.published_at,
     'weights',(SELECT COALESCE(jsonb_agg(jsonb_build_object('competencyId',cc.competency_id,'label',k.label,'weight',cc.weight)),'[]') FROM public.cycle_competencies cc JOIN public.competencies k ON k.id=cc.competency_id WHERE cc.cycle_id=c.id),
     'aggregate',CASE WHEN public.acts_as('direccion') OR public.acts_as('rrhh') THEN (SELECT jsonb_build_object('evaluated',count(*) FILTER (WHERE result IS NOT NULL),'average',round(avg(result),2)) FROM public.evaluations WHERE cycle_id=c.id AND (public.acts_as('rrhh') OR c.published_at IS NOT NULL)) END,
     'history',CASE WHEN public.acts_as('rrhh') THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('action',h.action,'reason',h.reason,'at',h.recorded_at) ORDER BY h.recorded_at),'[]') FROM public.cycle_history h WHERE h.cycle_id=c.id) END) ORDER BY c.starts_on DESC),'[]') FROM public.evaluation_cycles c),
  'evaluations',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',ev.id,'cycleId',ev.cycle_id,'employee',e.display_name,'code',e.code,'result',CASE WHEN public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR c.published_at IS NOT NULL THEN ev.result END,'submittedAt',ev.submitted_at,'mine',ev.employee_id=me,'evaluator',ev.evaluator_id=auth.uid(),
     'scores',CASE WHEN public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR c.published_at IS NOT NULL THEN (SELECT COALESCE(jsonb_object_agg(s.competency_id,s.score),'{}') FROM public.evaluation_scores s WHERE s.evaluation_id=ev.id) END)),'[]')
   FROM public.evaluations ev JOIN public.employees e ON e.id=ev.employee_id JOIN public.evaluation_cycles c ON c.id=ev.cycle_id
   WHERE public.acts_as('rrhh') OR ev.evaluator_id=auth.uid() OR (ev.employee_id=me AND c.published_at IS NOT NULL)));
END $$;

CREATE OR REPLACE FUNCTION public.m5_admin(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid:=(_d->>'cycleId')::uuid; c public.evaluation_cycles; total numeric; rid uuid;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'evaluation.'||_action,'evaluation_cycles',cid); END IF;
 IF cid IS NOT NULL THEN SELECT * INTO c FROM public.evaluation_cycles WHERE id=cid FOR UPDATE; IF c.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ciclo no encontrado.'); END IF; END IF;
 IF _action='competency' THEN INSERT INTO public.competencies(code,label,description,created_by) VALUES(upper(_d->>'code'),_d->>'label',_d->>'description',auth.uid()) RETURNING id INTO rid;
 ELSIF _action='cycle' THEN INSERT INTO public.evaluation_cycles(name,starts_on,ends_on,created_by) VALUES(_d->>'name',(_d->>'startsOn')::date,(_d->>'endsOn')::date,auth.uid()) RETURNING id INTO rid; cid:=rid;
 ELSIF _action='weights' THEN
  IF c.state<>'borrador' THEN RETURN jsonb_build_object('ok',false,'error','Solo se editan ponderaciones en borrador.'); END IF;
  SELECT sum((x->>'weight')::numeric) INTO total FROM jsonb_array_elements(_d->'weights') x;
  IF total IS NULL OR abs(total-100)>0.001 THEN RETURN jsonb_build_object('ok',false,'error','Las ponderaciones deben sumar exactamente 100 % (suma actual: '||COALESCE(total,0)||').'); END IF;
  DELETE FROM public.cycle_competencies WHERE cycle_id=cid;
  INSERT INTO public.cycle_competencies(cycle_id,competency_id,weight) SELECT cid,(x->>'competencyId')::uuid,(x->>'weight')::numeric FROM jsonb_array_elements(_d->'weights') x;
 ELSIF _action='assign' THEN
  IF c.state='cerrado' THEN RETURN jsonb_build_object('ok',false,'error','Ciclo cerrado.'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id=(_d->>'evaluatorId')::uuid AND r.role IN ('jefe','rrhh')) THEN RETURN jsonb_build_object('ok',false,'error','El evaluador debe ser una cuenta con rol Jefatura o RRHH.'); END IF;
  IF EXISTS(SELECT 1 FROM public.profiles WHERE id=(_d->>'evaluatorId')::uuid AND employee_id=(_d->>'employeeId')::uuid) THEN RETURN jsonb_build_object('ok',false,'error','Nadie puede evaluarse a sí mismo.'); END IF;
  INSERT INTO public.evaluations(cycle_id,employee_id,evaluator_id) VALUES(cid,(_d->>'employeeId')::uuid,(_d->>'evaluatorId')::uuid) ON CONFLICT (cycle_id,employee_id) DO UPDATE SET evaluator_id=EXCLUDED.evaluator_id WHERE evaluations.submitted_at IS NULL;
 ELSIF _action='activate' THEN
  IF NOT public.decision_ok('m5.scale') THEN RETURN public.blocked('m5.scale'); END IF;
  IF NOT public.decision_ok('m5.weights') THEN RETURN public.blocked('m5.weights'); END IF;
  SELECT sum(weight) INTO total FROM public.cycle_competencies WHERE cycle_id=cid;
  IF c.state<>'borrador' OR total IS NULL OR abs(total-100)>0.001 THEN RETURN jsonb_build_object('ok',false,'error','El ciclo requiere estado borrador y ponderaciones al 100 %.'); END IF;
  UPDATE public.evaluation_cycles SET state='activo',scale=public.decision_value('m5.scale') WHERE id=cid;
 ELSIF _action='close' THEN IF c.state<>'activo' THEN RETURN jsonb_build_object('ok',false,'error','Solo se cierra un ciclo activo.'); END IF; UPDATE public.evaluation_cycles SET state='cerrado',closed_at=now() WHERE id=cid;
 ELSIF _action='reopen' THEN
  IF c.state<>'cerrado' THEN RETURN jsonb_build_object('ok',false,'error','Solo se reabre un ciclo cerrado.'); END IF;
  IF COALESCE(length(trim(_d->>'reason')),0)<20 THEN RETURN jsonb_build_object('ok',false,'error','La reapertura formal exige justificación (mínimo 20 caracteres).'); END IF;
  UPDATE public.evaluation_cycles SET state='activo',closed_at=NULL,published_at=NULL WHERE id=cid;
 ELSIF _action='publish' THEN IF c.state<>'cerrado' OR c.published_at IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error','Solo se publican ciclos cerrados no publicados.'); END IF; UPDATE public.evaluation_cycles SET published_at=now() WHERE id=cid;
  INSERT INTO public.notifications(recipient_id,event_code,resource_id) SELECT p.id,'evaluation.published',ev.id FROM public.evaluations ev JOIN public.profiles p ON p.employee_id=ev.employee_id WHERE ev.cycle_id=cid AND ev.result IS NOT NULL ON CONFLICT DO NOTHING;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 IF cid IS NOT NULL THEN INSERT INTO public.cycle_history(cycle_id,action,reason,actor_id) VALUES(cid,_action,_d->>'reason',auth.uid()); END IF;
 PERFORM public.record_audit(auth.uid(),'evaluation.'||_action,'evaluation_cycles',COALESCE(cid,rid),'changed');
 RETURN jsonb_build_object('ok',true,'id',COALESCE(rid,cid));
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('ok',false,'error','Registro duplicado.'); WHEN check_violation OR not_null_violation OR foreign_key_violation OR invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Datos inválidos.');
END $$;

CREATE OR REPLACE FUNCTION public.m5_score(_evaluation uuid,_scores jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev public.evaluations; c public.evaluation_cycles; mn numeric; mx numeric; res numeric; missing integer;
BEGIN
 SELECT * INTO ev FROM public.evaluations WHERE id=_evaluation FOR UPDATE;
 IF ev.id IS NULL OR ev.evaluator_id<>auth.uid() OR NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'evaluation.score','evaluations',_evaluation); END IF;
 SELECT * INTO c FROM public.evaluation_cycles WHERE id=ev.cycle_id;
 IF c.state<>'activo' THEN RETURN jsonb_build_object('ok',false,'error','El ciclo no está activo; resultados protegidos.'); END IF;
 mn:=(c.scale->>'min')::numeric; mx:=(c.scale->>'max')::numeric;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(_scores) s WHERE s.value::numeric<mn OR s.value::numeric>mx OR NOT EXISTS(SELECT 1 FROM public.cycle_competencies WHERE cycle_id=c.id AND competency_id=s.key::uuid)) THEN RETURN jsonb_build_object('ok',false,'error','Puntaje fuera de la escala aprobada o competencia ajena al ciclo.'); END IF;
 SELECT count(*) INTO missing FROM public.cycle_competencies cc WHERE cc.cycle_id=c.id AND NOT _scores ? cc.competency_id::text;
 IF missing>0 THEN RETURN jsonb_build_object('ok',false,'error','Faltan puntajes de '||missing||' competencia(s).'); END IF;
 DELETE FROM public.evaluation_scores WHERE evaluation_id=_evaluation;
 INSERT INTO public.evaluation_scores(evaluation_id,competency_id,score) SELECT _evaluation,key::uuid,value::numeric FROM jsonb_each_text(_scores);
 SELECT round(sum(s.score*cc.weight)/100,2) INTO res FROM public.evaluation_scores s JOIN public.cycle_competencies cc ON cc.competency_id=s.competency_id AND cc.cycle_id=c.id WHERE s.evaluation_id=_evaluation;
 UPDATE public.evaluations SET result=res,submitted_at=now() WHERE id=_evaluation;
 PERFORM public.record_audit(auth.uid(),'evaluation.score','evaluations',_evaluation,'changed');
 RETURN jsonb_build_object('ok',true,'result',res);
EXCEPTION WHEN invalid_text_representation THEN RETURN jsonb_build_object('ok',false,'error','Puntajes inválidos.');
END $$;

-- ===== M6 =====
CREATE OR REPLACE FUNCTION public.m6_population(_cutoff date,_site uuid,_area uuid,_contract uuid) RETURNS SETOF public.employees LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT * FROM public.employees e WHERE e.hire_date<=_cutoff AND (e.termination_date IS NULL OR e.termination_date>=_cutoff) AND (_site IS NULL OR e.site_id=_site) AND (_area IS NULL OR e.area_id=_area) AND (_contract IS NULL OR e.contract_type_id=_contract) $$;
CREATE OR REPLACE FUNCTION public.m6_indicators(_from date,_to date,_cutoff date,_site uuid,_area uuid,_contract uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hc_cut integer; hc_from integer; hc_to integer; exits integer; avg_hc numeric; abs_h numeric; sched numeric; complete integer; perf numeric; req jsonb;
BEGIN
 IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.indicators','employees',NULL); END IF;
 IF _to<_from OR _cutoff<_from THEN RETURN jsonb_build_object('ok',false,'error','Periodo o fecha de corte incoherentes.'); END IF;
 SELECT count(*) INTO hc_cut FROM public.m6_population(_cutoff,_site,_area,_contract);
 SELECT count(*) INTO hc_from FROM public.m6_population(_from,_site,_area,_contract);
 SELECT count(*) INTO hc_to FROM public.m6_population(_to,_site,_area,_contract);
 SELECT count(*) INTO exits FROM public.employees e WHERE e.termination_date BETWEEN _from AND _to AND (_site IS NULL OR e.site_id=_site) AND (_area IS NULL OR e.area_id=_area) AND (_contract IS NULL OR e.contract_type_id=_contract);
 avg_hc:=(hc_from+hc_to)/2.0;
 IF public.decision_ok('m6.scheduled_hours') AND public.decision_ok('m6.absence_eligibility') THEN
  SELECT COALESCE(sum(n.hours),0) INTO abs_h FROM public.novelties n JOIN public.novelty_types t ON t.id=n.type_id JOIN public.m6_population(_cutoff,_site,_area,_contract) p ON p.id=n.employee_id WHERE n.state='aprobada' AND t.counts_absence AND n.starts_on<=_to AND n.ends_on>=_from;
  sched:=hc_cut*(public.decision_value('m6.scheduled_hours')->>'hours_per_employee_period')::numeric;
 END IF;
 req:=public.decision_value('m2.required_documents');
 IF req IS NOT NULL THEN
  SELECT count(*) INTO complete FROM public.m6_population(_cutoff,_site,_area,_contract) p WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(req->'catalog_codes') rc(code) WHERE NOT EXISTS(
   SELECT 1 FROM public.document_records d JOIN public.catalogs c ON c.id=d.catalog_id JOIN public.document_versions v ON v.document_id=d.id WHERE d.employee_id=p.id AND c.code=rc.code AND d.state='vigente' AND v.upload_state='cargado' AND (v.expires_on IS NULL OR v.expires_on>=_cutoff)));
 END IF;
 SELECT round(avg(ev.result),2) INTO perf FROM public.evaluations ev JOIN public.evaluation_cycles c ON c.id=ev.cycle_id JOIN public.m6_population(_cutoff,_site,_area,_contract) p ON p.id=ev.employee_id WHERE c.published_at IS NOT NULL AND c.ends_on BETWEEN _from AND _to AND ev.result IS NOT NULL;
 PERFORM public.record_audit(auth.uid(),'report.indicators','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'filters',jsonb_build_object('from',_from,'to',_to,'cutoff',_cutoff,'site',_site,'area',_area,'contract',_contract),
  'headcount',hc_cut,
  'turnover',CASE WHEN avg_hc=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(exits/avg_hc*100,2),'numerator',exits,'denominator',avg_hc) END,
  'absenteeism',CASE WHEN sched IS NULL THEN jsonb_build_object('value',NULL,'reason','Decisiones m6.scheduled_hours / m6.absence_eligibility pendientes') WHEN sched=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(abs_h/sched*100,2),'numerator',abs_h,'denominator',sched) END,
  'documentIntegrity',CASE WHEN req IS NULL THEN jsonb_build_object('value',NULL,'reason','Decisión m2.required_documents pendiente') WHEN hc_cut=0 THEN jsonb_build_object('value',NULL,'reason','Denominador cero') ELSE jsonb_build_object('value',round(complete::numeric/hc_cut*100,2),'numerator',complete,'denominator',hc_cut) END,
  'performance',CASE WHEN perf IS NULL THEN jsonb_build_object('value',NULL,'reason','Sin resultados publicados en el periodo') ELSE jsonb_build_object('value',perf) END,
  'bySite',(SELECT COALESCE(jsonb_agg(jsonb_build_object('site',s.name,'headcount',(SELECT count(*) FROM public.m6_population(_cutoff,s.id,_area,_contract))) ORDER BY s.name),'[]') FROM public.sites s WHERE _site IS NULL OR s.id=_site));
END $$;
CREATE OR REPLACE FUNCTION public.m6_detail_rows(_cutoff date,_site uuid,_area uuid,_contract uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'report.export_detail','employees',NULL); END IF;
 PERFORM public.record_audit(auth.uid(),'report.export_detail','employees',NULL,'allowed');
 RETURN jsonb_build_object('ok',true,'rows',COALESCE((SELECT jsonb_agg(jsonb_build_object('codigo',p.code,'nombre',p.display_name,'sede',s.name,'area',a.name,'cargo',po.name,'contrato',c.label,'ingreso',p.hire_date,'estado',p.status,'sintetico',p.synthetic) ORDER BY p.code)
  FROM public.m6_population(_cutoff,_site,_area,_contract) p LEFT JOIN public.sites s ON s.id=p.site_id LEFT JOIN public.areas a ON a.id=p.area_id LEFT JOIN public.positions po ON po.id=p.position_id LEFT JOIN public.catalogs c ON c.id=p.contract_type_id),'[]'));
END $$;
CREATE OR REPLACE FUNCTION public.m6_filters() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT (public.acts_as('rrhh') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'report.filters','sites',NULL); END IF;
 RETURN jsonb_build_object('ok',true,'sites',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.sites),'areas',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name) FROM public.areas),'contracts',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',label) ORDER BY label) FROM public.catalogs WHERE kind='contract' AND NOT synthetic)); END $$;
CREATE OR REPLACE FUNCTION public.m6_log_export(_format text,_detail boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF public.acts_as('rrhh') OR public.acts_as('direccion') THEN PERFORM public.record_audit(auth.uid(),'report.export_'||_format||CASE WHEN _detail THEN '_detail' ELSE '' END,'reports',NULL,'allowed'); END IF; END $$;

-- ===== Transversal RPC =====
CREATE OR REPLACE FUNCTION public.tr_admin(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid:=(_d->>'userId')::uuid; emp uuid;
BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'admin.'||_action,'user_roles',target); END IF;
 IF _action='users' THEN RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'enabled',p.access_enabled,'mustChange',p.must_change_password,'linked',p.employee_id IS NOT NULL,'roles',(SELECT COALESCE(jsonb_agg(role),'[]') FROM public.user_roles WHERE user_id=p.id)) ORDER BY p.display_name) FROM public.profiles p),'[]'));
 ELSIF _action IN ('grant','revoke') THEN
  IF target=auth.uid() THEN RETURN jsonb_build_object('ok',false,'error','No puedes modificar tus propios roles.'); END IF;
  IF _action='grant' THEN INSERT INTO public.user_roles(user_id,role) VALUES(target,(_d->>'role')::public.alfarh_role) ON CONFLICT DO NOTHING; ELSE DELETE FROM public.user_roles WHERE user_id=target AND role=(_d->>'role')::public.alfarh_role; END IF;
 ELSIF _action='assign' THEN
  SELECT id INTO emp FROM public.employees WHERE code=_d->>'employeeCode';
  IF emp IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=target AND role='jefe') THEN RETURN jsonb_build_object('ok',false,'error','Código de empleado inexistente o la cuenta no tiene rol Jefatura.'); END IF;
  INSERT INTO public.assignments(manager_user_id,employee_id,starts_on) VALUES(target,emp,COALESCE((_d->>'startsOn')::date,CURRENT_DATE));
 ELSIF _action='audit' THEN RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(x ORDER BY (x->>'id')::bigint DESC) FROM (SELECT jsonb_build_object('id',id,'actor',actor_id,'action',action,'resource',resource,'outcome',outcome,'at',recorded_at) x FROM public.audit_events ORDER BY id DESC LIMIT LEAST(COALESCE((_d->>'limit')::int,100),500)) q),'[]'));
 ELSIF _action='security_summary' THEN RETURN jsonb_build_object('ok',true,'denied24h',(SELECT count(*) FROM public.audit_events WHERE outcome='denied' AND recorded_at>now()-interval '24 hours'),'lockouts',(SELECT count(*) FROM public.auth_lockouts WHERE locked_until>now()),'sessions',(SELECT count(*) FROM public.app_sessions WHERE revoked_at IS NULL),'openCriticalDefects',(SELECT count(*) FROM public.defects WHERE state='abierto' AND severity IN ('critica','alta')));
 ELSIF _action='defects' THEN RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'title',title,'severity',severity,'state',state,'acceptance',acceptance_reference,'createdAt',created_at) ORDER BY created_at DESC) FROM public.defects),'[]'));
 ELSIF _action='defect' THEN
  IF _d ? 'id' THEN UPDATE public.defects SET state=_d->>'state',acceptance_reference=_d->>'acceptance',updated_at=now() WHERE id=(_d->>'id')::uuid; ELSE INSERT INTO public.defects(title,severity,created_by) VALUES(_d->>'title',_d->>'severity',auth.uid()); END IF;
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 PERFORM public.record_audit(auth.uid(),'admin.'||_action,'user_roles',target,'changed');
 RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN check_violation OR invalid_text_representation OR not_null_violation THEN RETURN jsonb_build_object('ok',false,'error','Datos inválidos.');
END $$;

CREATE OR REPLACE FUNCTION public.tr_record_decision(_key text,_value jsonb,_evidence text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m text;
BEGIN
 SELECT module INTO m FROM public.business_decisions WHERE key=_key;
 IF m IS NULL OR _key LIKE 'security.%' THEN RETURN jsonb_build_object('ok',false,'error','Esta decisión no se registra desde la aplicación.'); END IF;
 IF NOT ((m='TR' AND public.acts_as('ti')) OR (m<>'TR' AND public.acts_as('rrhh'))) THEN RETURN public.denied(auth.uid(),'decision.record','business_decisions',NULL); END IF;
 IF _value IS NULL OR COALESCE(length(trim(_evidence)),0)<10 THEN RETURN jsonb_build_object('ok',false,'error','Valor y referencia de aprobación documentada son obligatorios.'); END IF;
 UPDATE public.business_decisions SET value=_value,status='approved',approved_by=auth.uid(),approved_at=now(),evidence_reference=_evidence WHERE key=_key;
 INSERT INTO public.decision_history(decision_key,value,actor_id,evidence_reference) VALUES(_key,_value,auth.uid(),_evidence);
 PERFORM public.record_audit(auth.uid(),'decision.record','business_decisions',NULL,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.tr_exceptions(_action text,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE eid uuid:=(_d->>'id')::uuid;
BEGIN
 IF _action='request' THEN
  IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'exception.request','justified_exceptions',NULL); END IF;
  INSERT INTO public.justified_exceptions(resource,employee_id,justification,requested_by,expires_on) VALUES(_d->>'resource',(_d->>'employeeId')::uuid,_d->>'justification',auth.uid(),(_d->>'expiresOn')::date) RETURNING id INTO eid;
 ELSIF _action IN ('approve','reject') THEN
  IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'exception.decide','justified_exceptions',eid); END IF;
  IF COALESCE(length(trim(_d->>'reason')),0)<10 THEN RETURN jsonb_build_object('ok',false,'error','Motivo obligatorio.'); END IF;
  UPDATE public.justified_exceptions SET state=CASE WHEN _action='approve' THEN 'aprobada' ELSE 'rechazada' END,decided_by=auth.uid(),decided_at=now(),decision_reason=_d->>'reason' WHERE id=eid AND state='solicitada' AND requested_by<>auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Excepción no pendiente o solicitada por ti (se requiere otra persona).'); END IF;
 ELSIF _action='list' THEN
  IF NOT (public.acts_as('rrhh') OR public.acts_as('jefe') OR public.acts_as('direccion')) THEN RETURN public.denied(auth.uid(),'exception.list','justified_exceptions',NULL); END IF;
  RETURN jsonb_build_object('ok',true,'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',x.id,'resource',x.resource,'employee',e.code,'justification',x.justification,'state',x.state,'mine',x.requested_by=auth.uid(),'decisionReason',x.decision_reason,'createdAt',x.created_at) ORDER BY x.created_at DESC) FROM public.justified_exceptions x LEFT JOIN public.employees e ON e.id=x.employee_id WHERE public.acts_as('rrhh') OR x.requested_by=auth.uid()),'[]'));
 ELSE RETURN jsonb_build_object('ok',false,'error','Acción desconocida.'); END IF;
 PERFORM public.record_audit(auth.uid(),'exception.'||_action,'justified_exceptions',eid,'changed');
 RETURN jsonb_build_object('ok',true,'id',eid);
EXCEPTION WHEN check_violation OR invalid_text_representation OR not_null_violation THEN RETURN jsonb_build_object('ok',false,'error','Datos inválidos (justificación mínima 20 caracteres).');
END $$;

DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['decision_ok(text)','decision_value(text)','acts_as(public.alfarh_role)','my_employee()','manages(uuid)','denied(uuid,text,text,uuid)','m2_can_read_doc(uuid)','m2_generate_alerts_core(uuid,date)','m3_balance_core(uuid)','m3_business_days(date,date)','m3_can_see(uuid)','m3_log(uuid,text,text,text)','m6_population(date,uuid,uuid,uuid)','append_only()','blocked(text)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC, anon, authenticated'; EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO service_role'; END LOOP;
 FOREACH f IN ARRAY ARRAY['m2_list_documents(uuid)','m2_prepare_version(uuid,uuid,uuid,text,text,text,text,text,bigint,date)','m2_finish_version(uuid,text,boolean)','m2_authorize_download(uuid)','m2_retire_document(uuid)','m2_generate_alerts()','m2_list_alerts()','m2_certificate_data(uuid)','m3_overview(uuid)','m3_pending_approvals()','m3_submit(uuid,date,date,text,boolean,text,uuid)','m3_transition(uuid,text,text)','m3_record_movement(uuid,text,numeric,text)','m3_letter_data(uuid)','m3_signed(uuid,uuid,boolean)','m3_save_holiday(date,text,boolean)','m4_types()','m4_save_type(uuid,jsonb)','m4_submit(uuid,uuid,date,date,numeric,jsonb,jsonb,text,uuid)','m4_transition(uuid,text,text,jsonb)','m4_list(uuid)','m5_overview()','m5_admin(text,jsonb)','m5_score(uuid,jsonb)','m6_indicators(date,date,date,uuid,uuid,uuid)','m6_detail_rows(date,uuid,uuid,uuid)','m6_filters()','m6_log_export(text,boolean)','tr_admin(text,jsonb)','tr_record_decision(text,jsonb,text)','tr_exceptions(text,jsonb)'] LOOP
  EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC, anon'; EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO authenticated, service_role'; END LOOP;
END $$;