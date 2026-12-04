CREATE OR REPLACE FUNCTION public.m3_signed(_id uuid,_version uuid,_verify boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.vacation_requests; ver uuid:=_version;
BEGIN
 IF NOT public.acts_as('rrhh') THEN RETURN public.denied(auth.uid(),'vacation.signed','vacation_requests',_id); END IF;
 SELECT * INTO v FROM public.vacation_requests WHERE id=_id FOR UPDATE;
 IF v.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Solicitud no encontrada.'); END IF;
 IF _verify THEN
  UPDATE public.vacation_requests SET signed_verified_by=auth.uid(),signed_verified_at=now() WHERE id=_id AND signed_version_id IS NOT NULL AND signed_verified_at IS NULL;
 ELSE
  IF v.letter_generated_at IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Primero debe generarse y descargarse la carta.'); END IF;
  IF ver IS NULL THEN
   SELECT dv.id INTO ver FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id
    WHERE d.employee_id=v.employee_id AND d.purpose='carta_vacaciones' AND d.state='vigente' AND dv.upload_state='cargado' AND dv.created_at>=v.letter_generated_at ORDER BY dv.created_at DESC LIMIT 1;
  END IF;
  UPDATE public.vacation_requests r SET signed_version_id=ver WHERE r.id=_id AND ver IS NOT NULL AND EXISTS(SELECT 1 FROM public.document_versions dv JOIN public.document_records d ON d.id=dv.document_id WHERE dv.id=ver AND dv.upload_state='cargado' AND d.employee_id=r.employee_id AND d.purpose='carta_vacaciones');
 END IF;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No se encontró una carta firmada cargada (propósito "Carta de vacaciones firmada") posterior a la generación.'); END IF;
 PERFORM public.record_audit(auth.uid(),CASE WHEN _verify THEN 'vacation.signed_verified' ELSE 'vacation.signed_attached' END,'vacation_requests',_id,'changed');
 RETURN jsonb_build_object('ok',true);
END $$;