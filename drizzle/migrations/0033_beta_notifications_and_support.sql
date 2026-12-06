REVOKE ALL ON public.company_settings,public.company_assets,public.company_config_history,public.company_projects,public.position_groups,public.project_sites,public.area_placements FROM anon,authenticated;
CREATE TABLE public.academic_notification_receipts (
 notification_id uuid NOT NULL REFERENCES public.academic_notifications(id), user_id uuid NOT NULL REFERENCES public.profiles(id),
 read_at timestamptz, PRIMARY KEY(notification_id,user_id)
);
GRANT ALL ON public.academic_notification_receipts TO service_role;
ALTER TABLE public.academic_notification_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.academic_notification_receipts FROM anon,authenticated;
CREATE TABLE public.notification_delivery_keys (
 key text PRIMARY KEY, notification_id uuid NOT NULL REFERENCES public.notifications(id),created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.notification_delivery_keys TO service_role;
ALTER TABLE public.notification_delivery_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_delivery_keys FROM anon,authenticated;
CREATE TABLE public.support_tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 requester_id uuid NOT NULL REFERENCES public.profiles(id),category text NOT NULL CHECK(category IN ('acceso','documentos','vacaciones','novedades','desempeno','reportes','otro')),
 subject text NOT NULL CHECK(length(subject) BETWEEN 5 AND 120),description text NOT NULL CHECK(length(description) BETWEEN 10 AND 2000),
 state text NOT NULL DEFAULT 'abierto' CHECK(state IN ('abierto','en_atencion','resuelto','cerrado')),
 assigned_to uuid REFERENCES public.profiles(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 idempotency_key uuid NOT NULL,UNIQUE(requester_id,idempotency_key)
);
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_tickets FROM anon,authenticated;
CREATE INDEX support_tickets_owner_recent ON public.support_tickets(requester_id,updated_at DESC);
CREATE INDEX support_tickets_queue ON public.support_tickets(state,updated_at DESC);
CREATE TABLE public.support_ticket_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),ticket_id uuid NOT NULL REFERENCES public.support_tickets(id),actor_id uuid NOT NULL REFERENCES public.profiles(id),
 action text NOT NULL CHECK(action IN ('created','response','state','assigned')),message text CHECK(length(message)<=2000),
 state text,created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.support_ticket_history TO service_role;
ALTER TABLE public.support_ticket_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_ticket_history FROM anon,authenticated;
CREATE TRIGGER support_history_append_only BEFORE UPDATE OR DELETE ON public.support_ticket_history FOR EACH ROW EXECUTE FUNCTION public.append_only();
CREATE OR REPLACE FUNCTION public.beta_notify(_recipient uuid,_event text,_resource uuid,_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE nid uuid:=gen_random_uuid(); BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_recipient AND access_enabled) THEN RETURN;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_key||_recipient::text,0));
 IF EXISTS(SELECT 1 FROM public.notification_delivery_keys WHERE key=_key||':'||_recipient::text) THEN RETURN; END IF;
 -- Legacy events remain authoritative; do not duplicate an event already emitted by a use case.
 IF EXISTS(SELECT 1 FROM public.notifications WHERE recipient_id=_recipient AND event_code=_event AND resource_id IS NOT DISTINCT FROM _resource) THEN RETURN; END IF;
 INSERT INTO public.notifications(id,recipient_id,event_code,resource_id) VALUES(nid,_recipient,_event,_resource);
 INSERT INTO public.notification_delivery_keys(key,notification_id) VALUES(_key||':'||_recipient::text,nid);
END $$;
REVOKE ALL ON FUNCTION public.beta_notify(uuid,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_notify(uuid,text,uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.beta_notification_rows() RETURNS TABLE(id uuid,event text,resource_id uuid,created_at timestamptz,read_at timestamptz,source text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT n.id,n.event_code,n.resource_id,n.created_at,n.read_at,'event'::text FROM public.notifications n WHERE n.recipient_id=auth.uid() AND public.access_ready()
 UNION ALL
 SELECT a.id,a.event_code,a.resource_id,a.created_at,r.read_at,'academic'::text FROM public.academic_notifications a LEFT JOIN public.academic_notification_receipts r ON r.notification_id=a.id AND r.user_id=auth.uid() WHERE a.employee_id=public.my_employee() AND public.access_ready()
$$;
REVOKE ALL ON FUNCTION public.beta_notification_rows() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beta_notification_rows() TO service_role;
CREATE OR REPLACE FUNCTION public.beta_notifications(_page integer,_filter text,_source text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'notification.list','notifications',NULL); END IF;
 IF _page<1 OR _filter NOT IN ('all','unread','read') OR _source NOT IN ('all','event','academic') THEN RETURN jsonb_build_object('ok',false,'error','Filtro inválido.'); END IF;
 RETURN jsonb_build_object('ok',true,'unread',(SELECT count(*) FROM public.beta_notification_rows() WHERE read_at IS NULL),
 'total',(SELECT count(*) FROM public.beta_notification_rows() WHERE (_filter='all' OR (_filter='unread' AND read_at IS NULL) OR (_filter='read' AND read_at IS NOT NULL)) AND (_source='all' OR source=_source)),
 'items',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY created_at DESC,id),'[]') FROM (SELECT * FROM public.beta_notification_rows() WHERE (_filter='all' OR (_filter='unread' AND read_at IS NULL) OR (_filter='read' AND read_at IS NOT NULL)) AND (_source='all' OR source=_source) ORDER BY created_at DESC,id LIMIT 20 OFFSET (_page-1)*20)t));
END $$;
CREATE OR REPLACE FUNCTION public.beta_notification_mark(_id uuid,_source text,_read boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.access_ready() OR NOT EXISTS(SELECT 1 FROM public.beta_notification_rows() WHERE id=_id AND source=_source) THEN RETURN public.denied(auth.uid(),'notification.mark','notifications',_id); END IF;
 IF _source='event' THEN UPDATE public.notifications SET read_at=CASE WHEN _read THEN now() ELSE NULL END WHERE id=_id AND recipient_id=auth.uid();
 ELSIF _source='academic' THEN INSERT INTO public.academic_notification_receipts(notification_id,user_id,read_at) VALUES(_id,auth.uid(),CASE WHEN _read THEN now() ELSE NULL END) ON CONFLICT(notification_id,user_id) DO UPDATE SET read_at=excluded.read_at;
 ELSE RETURN jsonb_build_object('ok',false,'error','Origen inválido.'); END IF;
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION public.support_list(_page integer,_state text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'support.read','support',NULL); END IF;
 IF _page<1 OR _state NOT IN ('','abierto','en_atencion','resuelto','cerrado') THEN RETURN jsonb_build_object('ok',false,'error','Filtro inválido.'); END IF;
 RETURN jsonb_build_object('ok',true,'total',(SELECT count(*) FROM public.support_tickets WHERE (requester_id=auth.uid() OR public.acts_as('ti')) AND (_state='' OR state=_state)),
 'items',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY updated_at DESC),'[]') FROM (SELECT id,number,category,subject,state,assigned_to,created_at,updated_at FROM public.support_tickets WHERE (requester_id=auth.uid() OR public.acts_as('ti')) AND (_state='' OR state=_state) ORDER BY updated_at DESC LIMIT 20 OFFSET (_page-1)*20)t));
END $$;
CREATE OR REPLACE FUNCTION public.support_detail(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.support_tickets; BEGIN
 SELECT * INTO t FROM public.support_tickets WHERE id=_id AND public.access_ready() AND (requester_id=auth.uid() OR public.acts_as('ti'));
 IF t.id IS NULL THEN RETURN public.denied(auth.uid(),'support.read','support',_id); END IF;
 RETURN jsonb_build_object('ok',true,'ticket',jsonb_build_object('id',t.id,'number',t.number,'category',t.category,'subject',t.subject,'description',t.description,'state',t.state,'assignedTo',t.assigned_to,'createdAt',t.created_at),
 'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'action',action,'message',message,'state',state,'at',created_at,'mine',actor_id=auth.uid()) ORDER BY created_at),'[]') FROM public.support_ticket_history WHERE ticket_id=_id));
END $$;
CREATE OR REPLACE FUNCTION public.support_create(_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE rid uuid; r uuid; BEGIN
 IF NOT public.access_ready() THEN RETURN public.denied(auth.uid(),'support.create','support',NULL); END IF;
 IF length(trim(coalesce(_d->>'subject',''))) NOT BETWEEN 5 AND 120 OR length(trim(coalesce(_d->>'description',''))) NOT BETWEEN 10 AND 2000 OR (_d->>'subject')~'[<>]' OR (_d->>'description')~'[<>]' THEN RETURN jsonb_build_object('ok',false,'error','Revisa asunto y descripción. No incluyas etiquetas ni credenciales.'); END IF;
 SELECT id INTO rid FROM public.support_tickets WHERE requester_id=auth.uid() AND idempotency_key=(_d->>'key')::uuid;
 IF rid IS NOT NULL THEN RETURN jsonb_build_object('ok',true,'id',rid); END IF;
 IF (SELECT count(*) FROM public.support_tickets WHERE requester_id=auth.uid() AND created_at>now()-interval '1 hour')>=10 THEN RETURN jsonb_build_object('ok',false,'error','Demasiadas solicitudes recientes. Espera antes de crear otra.'); END IF;
 INSERT INTO public.support_tickets(requester_id,category,subject,description,idempotency_key) VALUES(auth.uid(),_d->>'category',trim(_d->>'subject'),trim(_d->>'description'),(_d->>'key')::uuid) RETURNING id INTO rid;
 INSERT INTO public.support_ticket_history(ticket_id,actor_id,action) VALUES(rid,auth.uid(),'created');
 FOR r IN SELECT user_id FROM public.user_roles WHERE role='ti' LOOP PERFORM public.beta_notify(r,'support.created',rid,'support.created:'||rid::text); END LOOP;
 PERFORM public.record_audit(auth.uid(),'support.create','support',rid,'allowed');
 RETURN jsonb_build_object('ok',true,'id',rid);
END $$;
CREATE OR REPLACE FUNCTION public.support_update(_id uuid,_d jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.support_tickets; newstate text:=_d->>'state'; msg text:=nullif(trim(_d->>'message'),''); assigned uuid:=nullif(_d->>'assignedTo','')::uuid; target uuid; BEGIN
 SELECT * INTO t FROM public.support_tickets WHERE id=_id AND public.access_ready() AND (requester_id=auth.uid() OR public.acts_as('ti')) FOR UPDATE;
 IF t.id IS NULL THEN RETURN public.denied(auth.uid(),'support.update','support',_id); END IF;
 IF msg IS NOT NULL AND (length(msg)>2000 OR msg~'[<>]') THEN RETURN jsonb_build_object('ok',false,'error','Respuesta inválida.'); END IF;
 IF newstate IS NOT NULL OR _d ? 'assignedTo' THEN
  IF NOT public.acts_as('ti') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RETURN public.denied(auth.uid(),'support.manage','support',_id); END IF;
  IF newstate IS NOT NULL AND newstate NOT IN ('abierto','en_atencion','resuelto','cerrado') THEN RETURN jsonb_build_object('ok',false,'error','Estado inválido.'); END IF;
  IF assigned IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=assigned AND role='ti') THEN RETURN jsonb_build_object('ok',false,'error','Solo TI puede atender tickets.'); END IF;
 END IF;
 IF msg IS NULL AND newstate IS NULL AND NOT (_d ? 'assignedTo') THEN RETURN jsonb_build_object('ok',false,'error','Escribe una respuesta o selecciona un cambio.'); END IF;
 IF msg IS NOT NULL THEN INSERT INTO public.support_ticket_history(ticket_id,actor_id,action,message) VALUES(_id,auth.uid(),'response',msg); END IF;
 IF newstate IS NOT NULL AND newstate<>t.state THEN INSERT INTO public.support_ticket_history(ticket_id,actor_id,action,state) VALUES(_id,auth.uid(),'state',newstate); END IF;
 IF _d ? 'assignedTo' AND assigned IS DISTINCT FROM t.assigned_to THEN INSERT INTO public.support_ticket_history(ticket_id,actor_id,action) VALUES(_id,auth.uid(),'assigned'); END IF;
 UPDATE public.support_tickets SET state=coalesce(newstate,state),assigned_to=CASE WHEN _d ? 'assignedTo' THEN assigned ELSE assigned_to END,updated_at=now() WHERE id=_id;
 IF public.acts_as('ti') THEN target:=t.requester_id; PERFORM public.beta_notify(target,'support.updated',_id,'support.update:'||_id::text||':'||txid_current()::text);
 ELSE FOR target IN SELECT user_id FROM public.user_roles WHERE role='ti' LOOP PERFORM public.beta_notify(target,'support.updated',_id,'support.update:'||_id::text||':'||txid_current()::text); END LOOP; END IF;
 PERFORM public.record_audit(auth.uid(),'support.update','support',_id,'allowed'); RETURN jsonb_build_object('ok',true);
END $$;
DO $$ DECLARE f text; BEGIN FOREACH f IN ARRAY ARRAY['beta_notifications(integer,text,text)','beta_notification_mark(uuid,text,boolean)','support_list(integer,text)','support_detail(uuid)','support_create(jsonb)','support_update(uuid,jsonb)'] LOOP EXECUTE 'REVOKE ALL ON FUNCTION public.'||f||' FROM PUBLIC,anon'; EXECUTE 'GRANT EXECUTE ON FUNCTION public.'||f||' TO authenticated,service_role'; END LOOP; END $$;