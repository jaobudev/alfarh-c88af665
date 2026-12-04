CREATE OR REPLACE FUNCTION public.finalize_initial_password_change(_user_id uuid, _session_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _pending boolean;
BEGIN
 IF _user_id IS NULL OR _session_id IS NULL THEN RAISE EXCEPTION 'invalid_input'; END IF;
 PERFORM 1 FROM public.app_sessions WHERE session_id=_session_id AND user_id=_user_id AND revoked_at IS NULL;
 IF NOT FOUND THEN
  INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'auth.password_change.finalize','profiles',_user_id,'denied');
  RAISE EXCEPTION 'session_invalid';
 END IF;
 SELECT must_change_password INTO _pending FROM public.profiles WHERE id=_user_id AND access_enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'profile_missing'; END IF;
 IF NOT _pending THEN RETURN 'already_done'; END IF;
 UPDATE public.profiles SET must_change_password=false WHERE id=_user_id;
 INSERT INTO public.audit_events(actor_id,action,resource,resource_id,outcome) VALUES(_user_id,'auth.password_change','profiles',_user_id,'changed');
 RETURN 'done';
END $$;
REVOKE ALL ON FUNCTION public.finalize_initial_password_change(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_initial_password_change(uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.complete_initial_password_change(uuid) IS 'DEPRECATED: unusable with service_role (auth.uid() null); replaced by finalize_initial_password_change';