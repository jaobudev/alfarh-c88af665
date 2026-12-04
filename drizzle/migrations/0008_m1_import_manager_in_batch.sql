CREATE OR REPLACE FUNCTION public.m1_import_core(_actor uuid, _key text, _rows jsonb, _commit boolean, _synthetic boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE prior public.import_batches; r jsonb; i int:=0; err text; res jsonb; results jsonb:='[]'::jsonb; ok int:=0; bad int:=0; codes text[]:='{}'; docs text[]:='{}'; dk text;
BEGIN
 IF _key !~ '^[A-Za-z0-9_-]{8,80}$' OR jsonb_typeof(_rows)<>'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('ok',false,'error','invalid_batch'); END IF;
 IF _commit THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('m1_import:'||_key,0));
  SELECT * INTO prior FROM public.import_batches WHERE idempotency_key=_key;
  IF FOUND THEN RETURN jsonb_build_object('ok',true,'replayed',true,'accepted',prior.accepted,'rejected',prior.rejected,'rows','[]'::jsonb); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('m1_employee_writes',0));
 END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(_rows) LOOP
  i:=i+1; err:=NULL;
  IF jsonb_typeof(r)<>'object' THEN err:='invalid'; ELSE
   err:=public.m1_validate_employee(r);
   IF err='managerCode' AND trim(r->>'managerCode')=ANY(codes) THEN err:=NULL; END IF;
   dk:=(r->>'documentType')||':'||(r->>'documentNumber');
   IF err IS NULL AND trim(r->>'code')=ANY(codes) THEN err:='batch_duplicate_code'; END IF;
   IF err IS NULL AND dk=ANY(docs) THEN err:='batch_duplicate_document'; END IF;
   IF err IS NULL AND EXISTS(SELECT 1 FROM public.employees WHERE code=trim(r->>'code')) THEN err:='duplicate_code'; END IF;
   IF err IS NULL AND EXISTS(SELECT 1 FROM public.employees WHERE document_type=r->>'documentType' AND document_number=r->>'documentNumber') THEN err:='duplicate_document'; END IF;
   IF err IS NULL THEN codes:=codes||trim(r->>'code'); docs:=docs||dk; END IF;
   IF err IS NULL AND _commit THEN
    res:=public.m1_apply_employee(_actor,NULL,r,_synthetic);
    IF NOT (res->>'ok')::boolean THEN err:=res->>'error'; END IF;
   END IF;
  END IF;
  IF err IS NULL THEN ok:=ok+1; ELSE bad:=bad+1; END IF;
  results:=results||jsonb_build_object('row',i,'ok',err IS NULL,'error',err,'code',left(coalesce(r->>'code',''),20));
 END LOOP;
 IF _commit THEN
  INSERT INTO public.import_batches(actor_id,idempotency_key,accepted,rejected) VALUES(_actor,_key,ok,bad);
  INSERT INTO public.audit_events(actor_id,action,resource,outcome) VALUES(_actor,'employee.import','import_batches','changed');
 END IF;
 RETURN jsonb_build_object('ok',true,'replayed',false,'preview',NOT _commit,'accepted',ok,'rejected',bad,'rows',results);
END $function$;
REVOKE ALL ON FUNCTION public.m1_import_core(uuid,text,jsonb,boolean,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.m1_import_core(uuid,text,jsonb,boolean,boolean) TO service_role;