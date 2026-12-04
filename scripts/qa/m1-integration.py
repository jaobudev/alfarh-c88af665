"""AC-01/AC-02 integration checks of the M1 database use cases (service-only core functions).
QA rows use prefix QA-<run>, synthetic=true, and are removed with m1_qa_cleanup at the end.
Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment (never printed).
Authorization (RRHH/jefe/empleado/TI/anon) is checked separately in check-m1-authz.py."""
import json, os, secrets, urllib.request, urllib.error
URL=os.environ['SUPABASE_URL']; KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']  # also needs SUPABASE_DB_URL
def rpc(fn, body):
    req=urllib.request.Request(f"{URL}/rest/v1/rpc/{fn}",data=json.dumps(body).encode(),method='POST',
        headers={'apikey':KEY,'Authorization':f'Bearer {KEY}','Content-Type':'application/json','User-Agent':'alfarh-qa/1.0'})
    try:
        with urllib.request.urlopen(req) as r: return json.loads(r.read() or 'null')
    except urllib.error.HTTPError as e: raise RuntimeError(e.read().decode()[:300])
import subprocess
def sql(q):  # read-only verification through the sandbox database connection
    out=subprocess.run(['psql',os.environ['SUPABASE_DB_URL'],'-Atc',f"select coalesce(json_agg(t),'[]') from ({q}) t"],capture_output=True,text=True,check=True).stdout
    return json.loads(out)
QA_ACTOR='00000000-0000-0000-0000-00000000a1a1'  # fixed QA-only actor id, not a real account
run=secrets.token_hex(3).upper(); P=f"QA-{run}"; K=f"QA_{run}"
results=[]
def check(name, cond, detail=''):
    results.append((name,bool(cond))); print(('PASS ' if cond else 'FAIL ')+name+('' if cond else f' :: {detail}'))
pos=sql("select p.code, a.code area from positions p join areas a on a.id=p.area_id order by p.code limit 1")[0]
site=sql('select code from sites order by code limit 1')[0]['code']
base=dict(documentType='CC',givenNames='Ana',familyNames='Prueba QA',siteCode=site,areaCode=pos['area'],positionCode=pos['code'],
          contractType='INDEFINIDO',hireDate='2024-01-15',status='activo',terminationDate=None,
          managerCode=sql("select code from employees where qa_hierarchy_root order by code limit 1")[0]['code'])
def emp(code,doc,**kw): return {**base,'code':code,'documentNumber':doc,**kw}
def apply(d,id=None): return rpc('m1_apply_employee',{'_actor':QA_ACTOR,'_id':id,'_d':d,'_synthetic':True})
try:
    seed_before=len(sql("select id from employees where synthetic and code not like 'QA-%'"))
    r=apply(emp(f'{P}-1','80000001')); check('AC-01 crear ficha válida',r['ok'],r); id1=r.get('id')
    check('AC-01 código único',apply(emp(f'{P}-1','80000002'))['error']=='duplicate_code')
    check('AC-01 tipo+número único',apply(emp(f'{P}-2','80000001'))['error']=='duplicate_document')
    check('Rechaza tipo documento no aprobado (TI)',apply(emp(f'{P}-3','80000003',documentType='TI'))['error']=='documentType')
    check('Rechaza contrato sintético/no aprobado',apply(emp(f'{P}-3','80000003',contractType='TEST'))['error']=='contractType')
    check('Rechaza fechas incoherentes',apply(emp(f'{P}-3','80000003',status='retirado',terminationDate='2023-01-01'))['error']=='dates')
    check('Rechaza activo con fecha de retiro',apply(emp(f'{P}-3','80000003',terminationDate='2024-02-01'))['error']=='dates')
    check('Rechaza nombres vacíos',apply(emp(f'{P}-3','80000003',givenNames=' '))['error']=='givenNames')
    check('Rechaza cargo de otra área',apply(emp(f'{P}-3','80000003',areaCode='NOPE'))['error'] in ('areaCode','positionCode'))
    r=apply(emp(f'{P}-1','80000099',contractType='FIJO'),id1); check('AC-01 actualizar ficha',r['ok'],r)
    hist=sql(f"select field,previous_value,next_value from employee_movements where employee_id='{id1}'")
    check('AC-01 historial con antes/después',{h['field'] for h in hist}=={'contract_type_id','document_number'},hist)
    check('Historial no expone número de documento',all('8000' not in (h['previous_value'] or '')+(h['next_value'] or '') for h in hist))
    # DEC-01.04 manager
    check('DEC-01.04 jefe obligatorio (ningún cargo máximo aprobado)',apply(emp(f'{P}-3','80000003',managerCode=''))['error']=='managerRequired')
    check('DEC-01.04 rechaza autojefatura',apply(emp(f'{P}-3','80000003',managerCode=f'{P}-3'))['error']=='managerSelf')
    check('DEC-01.04 rechaza jefe inexistente',apply(emp(f'{P}-3','80000003',managerCode='NOEXISTE'))['error']=='managerCode')
    r=apply(emp(f'{P}-4','80000004',managerCode=f'{P}-1')); id4=r.get('id'); check('Subordinado de ficha QA creado',r['ok'],r)
    r=apply(emp(f'{P}-1','80000099',contractType='FIJO',managerCode=f'{P}-4'),id1); check('DEC-01.04 impide ciclo de jefatura',r.get('error')=='manager_cycle',r)
    hist=sql(f"select field from employee_movements where employee_id='{id4}'"); check('Ciclo rechazado no deja historial',hist==[],hist)
    # DEC-01.05 termination
    check('DEC-01.05 retirado exige fecha',apply(emp(f'{P}-5','80000005',status='retirado'))['error']=='terminationRequired')
    check('DEC-01.05 baja sin fecha rechazada',rpc('m1_retire_core',{'_actor':QA_ACTOR,'_id':id4,'_termination':None})['error']=='terminationRequired')
    check('DEC-01.05 baja con fecha',rpc('m1_retire_core',{'_actor':QA_ACTOR,'_id':id4,'_termination':'2025-06-30'})['ok'])
    check('Baja repetida rechazada',rpc('m1_retire_core',{'_actor':QA_ACTOR,'_id':id4,'_termination':'2025-06-30'})['error']=='already_retired')
    st=sql(f"select status,termination_date::text td from employees where id='{id4}'")[0]; check('Baja conserva ficha con fecha',st=={'status':'retirado','td':'2025-06-30'},st)
    # AC-02: 10 mixed rows
    rows=[emp(f'{P}-A{i}',str(81000000+i)) for i in range(1,11)]
    rows[2]['documentType']='XX'; rows[5]['code']=f'{P}-A1'; rows[7]['code']=f'{P}-1'
    pv=rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':f'{K}_10','_rows':rows,'_commit':False,'_synthetic':True})
    check('AC-02 vista previa 10 filas: 7 válidas/3 rechazos',(pv['accepted'],pv['rejected'])==(7,3),pv)
    check('Vista previa no escribe',len(sql(f"select id from employees where code='{P}-A2'"))==0)
    r=rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':f'{K}_10','_rows':rows,'_commit':True,'_synthetic':True})
    check('AC-02 lote 10 filas confirmado 7/3',(r['accepted'],r['rejected'])==(7,3),r)
    errs={x['row']:x['error'] for x in r['rows'] if not x['ok']}
    check('Errores por fila (catálogo, duplicado en lote, existente)',errs=={3:'documentType',6:'batch_duplicate_code',8:'duplicate_code'},errs)
    r=rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':f'{K}_10','_rows':rows,'_commit':True,'_synthetic':True})
    check('AC-02 reproceso idempotente (no duplica)',r['replayed'] and len(sql(f"select id from employees where code like '{P}-A%'"))==7,r)
    # AC-02: 100 mixed rows
    rows=[emp(f'{P}-B{i}',str(82000000+i)) for i in range(1,101)]
    for i in range(0,10): rows[i]['contractType']='NOPE'
    for i in range(10,15): rows[i]['documentNumber']=str(82000000+20+i+1)
    for i,n in zip(range(15,20),[1,2,4,5,7]): rows[i]['code']=f'{P}-A{n}'  # codes accepted in the 10-row batch
    r=rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':f'{K}_100','_rows':rows,'_commit':True,'_synthetic':True})
    check('AC-02 lote 100 filas mixtas: 80 aceptadas/20 rechazadas',(r['accepted'],r['rejected'])==(80,20),(r['accepted'],r['rejected']))
    kinds=[x['error'] for x in r['rows'] if not x['ok']]
    check('100 filas: 10 catálogo, 5 duplicado en lote, 5 existentes',(kinds.count('contractType'),kinds.count('batch_duplicate_document'),kinds.count('duplicate_code'))==(10,5,5),kinds)
    # manager referencing an earlier row of the same batch
    rows=[emp(f'{P}-C1',str(83000001)),emp(f'{P}-C2',str(83000002),managerCode=f'{P}-C1'),emp(f'{P}-C3',str(83000003),managerCode=f'{P}-C9')]
    r=rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':f'{K}_mgr','_rows':rows,'_commit':True,'_synthetic':True})
    check('Importación: jefe en fila previa del lote aceptado; jefe inexistente rechazado',[x['error'] for x in r['rows']]==[None,None,'managerCode'],r['rows'])
    # real concurrency: simultaneous writers
    from concurrent.futures import ThreadPoolExecutor
    rows=[emp(f'{P}-D{i}',str(84000000+i)) for i in range(1,41)]
    with ThreadPoolExecutor(6) as ex: rs=list(ex.map(lambda k:rpc('m1_import_core',{'_actor':QA_ACTOR,'_key':k,'_rows':rows,'_commit':True,'_synthetic':True}),[f'{K}_cc1',f'{K}_cc2',f'{K}_cc3',f'{K}_cc1',f'{K}_cc2',f'{K}_cc3']))
    created=sum(x['accepted'] for x in rs if not x.get('replayed')); n=len(sql(f"select id from employees where code like '{P}-D%'"))
    check(f'Concurrencia: 6 lotes simultáneos (3 claves) crean 40 sin duplicar',n==40 and created==40 and sum(1 for x in rs if x.get('replayed'))==3,(n,created,[x.get('replayed') for x in rs]))
    with ThreadPoolExecutor(8) as ex: rs=list(ex.map(lambda i:apply(emp(f'{P}-E1',str(85000000+i))),range(8)))
    check('Concurrencia: 8 altas simultáneas con mismo código → 1 creada',sum(1 for x in rs if x['ok'])==1 and all(x.get('error')=='duplicate_code' for x in rs if not x['ok']),rs)
    check('Seed de 200 sintéticos intacto',len(sql("select id from employees where synthetic and code not like 'QA-%'"))==seed_before==200)
finally:
    c=rpc('m1_qa_cleanup',{'_prefix':P}); left=len(sql(f"select id from employees where code like '{P}%'"))
    check(f'Limpieza QA ({c["deleted"]} filas) sin residuos',left==0)
print(f"\n{sum(ok for _,ok in results)}/{len(results)} comprobaciones")
raise SystemExit(0 if all(ok for _,ok in results) else 1)
