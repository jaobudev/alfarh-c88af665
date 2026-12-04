-- SEG-02 · CANDIDATO NO APLICADO (revisado 04/12/2026). NO ejecutar como migración en Lovable Cloud.
-- Motivo: Lovable Cloud no expone registro de Auth Hooks (Password Verification Attempt). Una función
-- instalada NO equivale a un hook activo. Aplicar solo en un backend donde el hook pueda registrarse de
-- forma soportada (Supabase administrado Team/Enterprise o self-hosted), tras autorización humana.
-- Semántica oficial usada: evento {user_id, valid}; respuesta {"decision":"continue"} o
-- {"decision":"reject","message":..., "should_logout_user":bool}. Nada más se asume.
-- Política: se lee de business_decisions 'security.lock_duration' (DEC-09.02 aprobada: 5 fallos, 15 min).

CREATE TABLE IF NOT EXISTS public.auth_hook_lockouts(
 user_id uuid PRIMARY KEY,                      -- sin FK a auth.users (regla del proyecto)
 consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
 locked_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.auth_hook_lockouts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.auth_hook_lockouts TO supabase_auth_admin;
GRANT ALL ON public.auth_hook_lockouts TO service_role;
ALTER TABLE public.auth_hook_lockouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY auth_hook_lockouts_auth_admin ON public.auth_hook_lockouts
 FOR ALL TO supabase_auth_admin USING (true) WITH CHECK (true);
-- anon/authenticated: sin grants ni políticas (denegación por defecto).

-- Modo de conteo: 'app' (actual, auth_login_begin) o 'hook'. Evita doble contador.
CREATE TABLE IF NOT EXISTS public.seg02_lockout_mode(
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 mode text NOT NULL DEFAULT 'app' CHECK (mode IN ('app','hook')),
 changed_by uuid, changed_at timestamptz NOT NULL DEFAULT now(), evidence_reference text
);
INSERT INTO public.seg02_lockout_mode(singleton) VALUES (true) ON CONFLICT DO NOTHING;
REVOKE ALL ON public.seg02_lockout_mode FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.seg02_lockout_mode TO supabase_auth_admin;
GRANT ALL ON public.seg02_lockout_mode TO service_role;
ALTER TABLE public.seg02_lockout_mode ENABLE ROW LEVEL SECURITY;
CREATE POLICY seg02_mode_auth_admin_read ON public.seg02_lockout_mode FOR SELECT TO supabase_auth_admin USING (true);

CREATE OR REPLACE FUNCTION public.hook_password_verification_attempt(event jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid; ok boolean; cfg jsonb; threshold int; minutes int; r public.auth_hook_lockouts;
 generic constant text := 'No fue posible iniciar sesión. Verifica tus datos o inténtalo más tarde.';
BEGIN
 uid := (event->>'user_id')::uuid; ok := coalesce((event->>'valid')::boolean, false);
 IF (SELECT mode FROM public.seg02_lockout_mode) <> 'hook' THEN
  RETURN jsonb_build_object('decision','continue');          -- inactivo: el contador app sigue siendo el único
 END IF;
 SELECT value INTO cfg FROM public.business_decisions WHERE key='security.lock_duration' AND status='approved';
 IF cfg IS NULL THEN                                          -- sin política aprobada: denegar (deny-by-default)
  RETURN jsonb_build_object('decision','reject','message',generic,'should_logout_user',false);
 END IF;
 threshold := (cfg->>'failureThreshold')::int; minutes := (cfg->>'lockMinutes')::int;
 INSERT INTO public.auth_hook_lockouts(user_id) VALUES (uid) ON CONFLICT DO NOTHING;
 SELECT * INTO r FROM public.auth_hook_lockouts WHERE user_id = uid FOR UPDATE;   -- serializa intentos concurrentes
 IF r.locked_until IS NOT NULL AND r.locked_until > now() THEN
  -- Bloqueado: se rechaza incluso la contraseña correcta; los intentos no extienden el bloqueo (mitiga DoS prolongado).
  RETURN jsonb_build_object('decision','reject','message',generic,'should_logout_user',false);
 END IF;
 IF r.locked_until IS NOT NULL THEN r.consecutive_failures := 0; END IF;          -- bloqueo expirado: contador nuevo
 IF ok THEN
  UPDATE public.auth_hook_lockouts SET consecutive_failures=0, locked_until=NULL, updated_at=now() WHERE user_id=uid;
  RETURN jsonb_build_object('decision','continue');
 END IF;
 r.consecutive_failures := r.consecutive_failures + 1;
 IF r.consecutive_failures >= threshold THEN
  UPDATE public.auth_hook_lockouts SET consecutive_failures=0, locked_until=now()+make_interval(mins=>minutes), updated_at=now() WHERE user_id=uid;
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(NULL,'auth.hook_lock','auth',uid,'locked');
 ELSE
  UPDATE public.auth_hook_lockouts SET consecutive_failures=r.consecutive_failures, locked_until=NULL, updated_at=now() WHERE user_id=uid;
 END IF;
 RETURN jsonb_build_object('decision','continue');            -- Auth rechaza la contraseña inválida por sí mismo
END $$;
REVOKE EXECUTE ON FUNCTION public.hook_password_verification_attempt(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_password_verification_attempt(jsonb) TO supabase_auth_admin;
-- Nota: requiere grant de INSERT en audit_events y SELECT en business_decisions al dueño (postgres) — ya lo tiene como SECURITY DEFINER.

-- Desbloqueo administrativo auditado (sin reset automático); solo operador con service_role, motivo obligatorio.
CREATE OR REPLACE FUNCTION public.seg02_admin_unlock(_user_id uuid, _operator uuid, _reason text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF length(coalesce(trim(_reason),'')) < 10 THEN RAISE EXCEPTION 'reason required'; END IF;
 UPDATE public.auth_hook_lockouts SET consecutive_failures=0, locked_until=NULL, updated_at=now() WHERE user_id=_user_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_operator,'auth.admin_unlock','auth',_user_id,'changed');
 RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION public.seg02_admin_unlock(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seg02_admin_unlock(uuid,uuid,text) TO service_role;
-- El motivo NO se guarda en audit_events (columnas mínimas); conservarlo en el acta del operador.
