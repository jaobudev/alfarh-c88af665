CREATE TABLE public.employee_projects(employee_id uuid NOT NULL REFERENCES public.employees(id),project_id uuid NOT NULL REFERENCES public.company_projects(id),starts_on date NOT NULL,ends_on date,CHECK(ends_on IS NULL OR ends_on>=starts_on),PRIMARY KEY(employee_id,project_id,starts_on));
GRANT ALL ON public.employee_projects TO service_role;
ALTER TABLE public.employee_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.employee_projects FROM anon,authenticated;
CREATE INDEX employee_project_filter ON public.employee_projects(project_id,employee_id,starts_on,ends_on);
CREATE OR REPLACE FUNCTION public.ti_users(_d jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q text:=left(coalesce(_d->>'search',''),160);pg integer:=greatest(1,coalesce((_d->>'page')::integer,1));sz integer:=least(50,greatest(1,coalesce((_d->>'pageSize')::integer,10)));result jsonb;BEGIN
 IF NOT public.acts_as('ti') THEN RETURN public.denied(auth.uid(),'users.read','profiles',NULL);END IF;
 WITH rows AS (SELECT p.id,p.display_name name,u.email,p.access_enabled enabled,p.must_change_password "mustChange",p.employee_id "employeeId",e.code "employeeCode",e.display_name "employeeName",r.role::text role,EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=p.id AND f.factor_type='totp' AND f.status='verified') "mfaVerified",e.site_id,e.area_id,e.hire_date,e.termination_date,coalesce(s.city,s.name) city FROM public.profiles p JOIN auth.users u ON u.id=p.id LEFT JOIN public.employees e ON e.id=p.employee_id LEFT JOIN public.sites s ON s.id=e.site_id LEFT JOIN public.user_roles r ON r.user_id=p.id),
 filtered AS (SELECT id,name,email,enabled,"mustChange","employeeId","employeeCode","employeeName",role,"mfaVerified" FROM rows WHERE
 (q='' OR name ILIKE '%'||q||'%' OR email ILIKE '%'||q||'%' OR "employeeCode" ILIKE '%'||q||'%') AND (coalesce(_d->>'role','')='' OR role=_d->>'role') AND (coalesce(_d->>'state','')='' OR enabled=(_d->>'state'='enabled'))
 AND (nullif(_d->>'site','') IS NULL OR site_id=(_d->>'site')::uuid) AND (nullif(_d->>'area','') IS NULL OR area_id=(_d->>'area')::uuid)
 AND (coalesce(_d->>'city','')='' OR city=_d->>'city')
 AND (nullif(_d->>'project','') IS NULL OR EXISTS(SELECT 1 FROM public.employee_projects ep WHERE ep.employee_id="employeeId" AND ep.project_id=(_d->>'project')::uuid AND ep.starts_on<=CURRENT_DATE AND (ep.ends_on IS NULL OR ep.ends_on>=CURRENT_DATE)))
 AND (nullif(_d->>'hireFrom','') IS NULL OR hire_date>=(_d->>'hireFrom')::date) AND (nullif(_d->>'hireTo','') IS NULL OR hire_date<=(_d->>'hireTo')::date)
 AND (nullif(_d->>'terminationFrom','') IS NULL OR termination_date>=(_d->>'terminationFrom')::date) AND (nullif(_d->>'terminationTo','') IS NULL OR termination_date<=(_d->>'terminationTo')::date)),
 page_rows AS (SELECT * FROM filtered ORDER BY name,id LIMIT sz OFFSET(pg-1)*sz)
 SELECT jsonb_build_object('ok',true,'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM page_rows x),'[]'),'total',(SELECT count(*) FROM filtered),'stats',jsonb_build_object('total',(SELECT count(*) FROM rows),'enabled',(SELECT count(*) FROM rows WHERE enabled),'mfa',(SELECT count(*) FROM rows WHERE "mfaVerified"),'pending',(SELECT count(*) FROM rows WHERE "mustChange"))) INTO result;
 PERFORM public.record_audit(auth.uid(),'users.read','profiles',NULL,'allowed');RETURN result;END $$;
REVOKE ALL ON FUNCTION public.ti_users(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ti_users(jsonb) TO authenticated,service_role;