CREATE OR REPLACE FUNCTION public.security_status() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles; st text; enterprise boolean; academic boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501'; END IF;
 st:=public.app_session_state(true);
 SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
 enterprise:=public.decision_ok('security.activation_evidence');
 academic:=public.academic_data_ready();
 RETURN jsonb_build_object(
  'session',st,
  'aal',COALESCE(auth.jwt()->>'aal','aal1'),
  'mfaRequired',public.mfa_required(),
  'mustChangePassword',COALESCE(p.must_change_password,true),
  'accessEnabled',COALESCE(p.access_enabled,false),
  'activationEvidence',(SELECT status FROM public.business_decisions WHERE key='security.activation_evidence'),
  'academicException',CASE WHEN public.academic_exception_active() THEN 'active' WHEN EXISTS(SELECT 1 FROM public.business_decisions WHERE key='security.academic_exception' AND value->>'revokedAt' IS NOT NULL) THEN 'revoked' ELSE 'pending' END,
  'accessBasis',CASE WHEN enterprise THEN 'enterprise_evidence' WHEN academic THEN 'academic_exception' ELSE 'none' END,
  'seg02Status','open',
  'bootstrapEligible',public.academic_exception_active() AND lower(coalesce(auth.jwt()->>'email',''))='admin.ti@alfarh.invalid' AND p.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid()) AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='ti'),
  'ready',public.access_ready()
 );
END $$;
REVOKE ALL ON FUNCTION public.security_status() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.security_status() TO authenticated,service_role;
