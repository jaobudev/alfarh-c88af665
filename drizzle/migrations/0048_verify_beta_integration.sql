DO $$
BEGIN
 IF to_regclass('public.document_template_versions') IS NULL
  OR to_regclass('public.document_submissions') IS NULL
  OR to_regclass('public.beta_permission_options') IS NULL
  OR to_regclass('public.beta_permission_history') IS NULL
  OR to_regclass('public.beta_home_layouts') IS NULL THEN
  RAISE EXCEPTION 'Beta integration is missing a required table';
 END IF;
 IF EXISTS(
  SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public'
   AND c.relname IN ('document_template_versions','document_submissions','beta_permission_options','beta_permission_history','beta_home_layouts')
   AND NOT c.relrowsecurity
 ) THEN
  RAISE EXCEPTION 'Beta integration has a table without row security';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='document_versions' AND column_name='observations')
  OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='evaluations' AND column_name='scheduled_on')
  OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='evaluations' AND column_name='due_on')
  OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='evaluations' AND column_name='observations') THEN
  RAISE EXCEPTION 'Beta integration is missing a required column';
 END IF;
 IF to_regprocedure('public.beta_document_data(text,uuid)') IS NULL
  OR to_regprocedure('public.beta_submission_review(uuid,boolean,text)') IS NULL
  OR to_regprocedure('public.beta_m6_indicators(date,date,date,uuid,uuid,uuid,uuid,text,uuid)') IS NULL
  OR to_regprocedure('public.beta_permission_set(public.alfarh_role,uuid,boolean,boolean,text)') IS NULL
  OR to_regprocedure('public.beta_scheduled_expiry_tick()') IS NULL THEN
  RAISE EXCEPTION 'Beta integration is missing a required function';
 END IF;
 IF (SELECT count(*) FROM public.beta_home_layouts) <> 5 THEN
  RAISE EXCEPTION 'Beta home layouts are incomplete';
 END IF;
 IF COALESCE((SELECT enabled FROM public.scheduled_jobs WHERE code='m2.expiry_review'),false) THEN
  RAISE EXCEPTION 'The expiry scheduler must remain disabled';
 END IF;
END $$;