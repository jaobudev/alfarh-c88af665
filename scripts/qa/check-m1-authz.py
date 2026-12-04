"""M1 negative authorization checks (AT-02) with isolated QA accounts, removed at the end.
While security.activation_evidence is pending, every role must be denied every M1 use case;
service-only core functions must be unreachable for authenticated and anonymous callers."""
import os, secrets, requests
BASE=os.environ['SUPABASE_URL'].rstrip('/'); KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']; PUB=os.environ['SUPABASE_PUBLISHABLE_KEY']
ADMIN={'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json','User-Agent':'alfarh-qa'}
if KEY.startswith('sb_'): ADMIN.pop('Authorization')
def admin(m,p,b=None):
    r=requests.request(m,BASE+p,headers=ADMIN,json=b,timeout=30)
    if not r.ok: raise RuntimeError('admin op failed '+str(r.status_code))
    return r.json() if r.content else {}
USE_CASES={'m1_search_employees':{'_search':'','_site':'','_area':'','_status':'','_contract':'','_page':1,'_page_size':25},
 'm1_upsert_employee':{'_id':None,'_d':{'code':'QA-X'}},'m1_retire_employee':{'_id':'00000000-0000-0000-0000-000000000001','_termination':None},
 'm1_import_batch':{'_idempotency_key':'QA_authz_probe','_rows':[{}],'_commit':False},'m1_aggregates':{},'m1_catalogs':{},
 'employee_card':{'_id':'00000000-0000-0000-0000-000000000001'}}
CORE={'m1_apply_employee':{'_actor':None,'_id':None,'_d':{},'_synthetic':True},'m1_import_core':{'_actor':None,'_key':'QA_x_probe','_rows':[{}],'_commit':True,'_synthetic':True},
 'm1_retire_core':{'_actor':None,'_id':None,'_termination':None},'m1_qa_cleanup':{'_prefix':'QA-xx'}}
checks=[]; ids=[]
def ok(name,cond):
    checks.append((name,bool(cond))); print(('PASS ' if cond else 'FAIL ')+name)
def denied(res): return res.status_code in (401,403,404) or (res.ok and isinstance(res.json(),dict) and res.json().get('denied') is True or (res.ok and isinstance(res.json(),dict) and res.json().get('error')=='denied'))
try:
    for fn,b in {**USE_CASES,**CORE}.items():
        r=requests.post(BASE+'/rest/v1/rpc/'+fn,headers={'apikey':PUB,'Content-Type':'application/json'},json=b,timeout=30)
        ok(f'anon: {fn} denegado',r.status_code in (401,403,404))
    import subprocess
    emps=subprocess.run(['psql',os.environ['SUPABASE_DB_URL'],'-Atc',"select e.id from employees e where status='activo' and not exists(select 1 from profiles p where p.employee_id=e.id) order by code limit 2"],capture_output=True,text=True,check=True).stdout.split()
    for role in ['ti','rrhh','jefe','direccion','empleado']:
        email=f'qa-m1-{role}-{secrets.token_hex(4)}@alfarh.invalid'; pw=secrets.token_urlsafe(40)
        uid=admin('POST','/auth/v1/admin/users',{'email':email,'password':pw,'email_confirm':True})['id']; ids.append(uid)
        admin('POST','/rest/v1/rpc/provision_identity',{'_user_id':uid,'_role':role,'_employee_id':{'jefe':emps[0],'empleado':emps[1]}.get(role),'_display_name':'Cuenta QA '+role})
        t=requests.post(BASE+'/auth/v1/token?grant_type=password',headers={'apikey':PUB,'Content-Type':'application/json'},json={'email':email,'password':pw},timeout=30).json()['access_token']
        h={'apikey':PUB,'Authorization':'Bearer '+t,'Content-Type':'application/json'}
        for fn,b in USE_CASES.items():
            ok(f'{role}: {fn} denegado (acceso no habilitado)',denied(requests.post(BASE+'/rest/v1/rpc/'+fn,headers=h,json=b,timeout=30)))
        for fn,b in CORE.items():
            ok(f'{role}: núcleo {fn} inaccesible',requests.post(BASE+'/rest/v1/rpc/'+fn,headers=h,json=b,timeout=30).status_code in (401,403,404))
        for table in ['employees','employee_movements','import_batches']:
            r=requests.post(BASE+'/rest/v1/'+table,headers=h,json={},timeout=30); ok(f'{role}: escritura directa {table} denegada',not r.ok)
        r=requests.delete(BASE+'/rest/v1/employees?code=like.EMP*',headers={**h,'Prefer':'return=representation'},timeout=30)
        ok(f'{role}: borrado directo de fichas denegado',(not r.ok) or r.json()==[])
finally:
    for uid in ids: admin('DELETE','/auth/v1/admin/users/'+uid)
    print('Cuentas QA eliminadas:',len(ids))
print(f"{sum(c for _,c in checks)}/{len(checks)} comprobaciones")
raise SystemExit(0 if all(c for _,c in checks) else 1)
