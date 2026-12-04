import os,json,secrets,asyncio,requests
from pathlib import Path
from playwright.async_api import async_playwright
BASE=os.environ['SUPABASE_URL'].rstrip('/')
KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']
PUB=os.environ['SUPABASE_PUBLISHABLE_KEY']
ADMIN={'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'}
if KEY.startswith('sb_'): ADMIN.pop('Authorization')
def admin(method,path,body=None):
 r=requests.request(method,BASE+path,headers=ADMIN,json=body,timeout=30)
 if not r.ok: raise RuntimeError('Administrative operation failed: '+str(r.status_code))
 return r.json() if r.content else {}
async def main():
 ids=[];checks=[]
 try:
  employees=admin('GET','/rest/v1/employees?select=id,code&status=eq.activo&order=code&limit=3')
  roles=['ti','rrhh','jefe','direccion','empleado'];accounts=[]
  for index,role in enumerate(roles):
   password=secrets.token_urlsafe(48);email='qa-'+role+'-'+secrets.token_hex(5)+'@alfarh.invalid'
   account=admin('POST','/auth/v1/admin/users',{'email':email,'password':password,'email_confirm':True})
   uid=account['id'];ids.append(uid)
   link=employees[0]['id'] if role=='jefe' else employees[1]['id'] if role=='empleado' else None
   admin('POST','/rest/v1/rpc/provision_identity',{'_user_id':uid,'_role':role,'_employee_id':link,'_display_name':'Cuenta QA '+role})
   r=requests.post(BASE+'/auth/v1/token?grant_type=password',headers={'apikey':PUB,'Content-Type':'application/json'},json={'email':email,'password':password},timeout=30)
   assert r.status_code==200,'Real sign-in failed'
   token=r.json()['access_token'];h={'apikey':PUB,'Authorization':'Bearer '+token,'Content-Type':'application/json'}
   for table in ['employees','employee_sensitive','employee_movements']:
    r=requests.get(BASE+'/rest/v1/'+table+'?select=*',headers=h,timeout=30)
    assert r.status_code in (401,403),'Direct table access exposed'
    checks.append(role+': denied direct '+table)
   r=requests.post(BASE+'/rest/v1/rpc/list_employee_cards',headers=h,json={'_search':'','_page':1,'_page_size':25},timeout=30)
   assert r.ok and r.json()['denied'] is True and r.json()['rows']==[]
   checks.append(role+': pending access denied via RPC')
   r=requests.patch(BASE+'/rest/v1/profiles?id=eq.'+uid,headers=h,json={'access_enabled':True,'must_change_password':False},timeout=30)
   print('Profile mutation response:',r.status_code)
   unchanged=requests.get(BASE+'/rest/v1/profiles?select=access_enabled,must_change_password&id=eq.'+uid,headers=h,timeout=30)
   assert unchanged.ok and unchanged.json()[0]['access_enabled'] is False and unchanged.json()[0]['must_change_password'] is True
   checks.append(role+': cannot activate own profile')
   r=requests.post(BASE+'/rest/v1/user_roles',headers=h,json={'user_id':uid,'role':'rrhh'},timeout=30)
   assert not r.ok, 'Role mutation unexpectedly accepted'
   checks.append(role+': cannot promote role')
   r=requests.post(BASE+'/rest/v1/rpc/provision_identity',headers=h,json={'_user_id':uid,'_role':'rrhh','_employee_id':None,'_display_name':'attack'},timeout=30)
   assert r.status_code in (401,403,404)
   checks.append(role+': cannot call privileged provisioning')
   r=requests.get(BASE+'/rest/v1/notifications?select=recipient_id',headers=h,timeout=30)
   assert r.ok and all(n['recipient_id']==uid for n in r.json())
   checks.append(role+': own notifications only')
   accounts.append((email,password,uid,h))
  email,password,uid,h=accounts[-1]
  r=requests.put(BASE+'/auth/v1/user',headers=h,json={'data':{'role':'rrhh','access_enabled':True}},timeout=30)
  assert r.ok
  r=requests.post(BASE+'/rest/v1/rpc/has_role',headers=h,json={'_user_id':uid,'_role':'rrhh'},timeout=30)
  assert r.ok and r.json() is False
  checks.append('Editable metadata does not assign roles')
  r=requests.post(BASE+'/rest/v1/rpc/list_employee_cards',headers={'apikey':PUB},json={},timeout=30)
  assert r.status_code in (401,403)
  checks.append('Anonymous RPC denied')
  r=requests.post(BASE+'/auth/v1/signup',headers={'apikey':PUB,'Content-Type':'application/json'},json={'email':'signup-'+secrets.token_hex(8)+'@alfarh.invalid','password':secrets.token_urlsafe(48)},timeout=30)
  assert r.status_code>=400
  checks.append('Public signup denied')
  async with async_playwright() as p:
   browser=await p.chromium.launch(headless=True);context=await browser.new_context();page=await context.new_page();errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto('http://localhost:8080/empleados',wait_until='networkidle')
   assert page.url.endswith('/auth')
   await page.get_by_label('Correo electrónico').fill(email)
   await page.get_by_label('Contraseña',exact=True).fill(password)
   await page.get_by_role('button',name='Ingresar',exact=True).click()
   await page.wait_for_url('**/dashboard')
   await page.get_by_role('heading',name='Mi espacio de trabajo').wait_for()
   await page.screenshot(path='/tmp/browser/alfarh-phase1/signed-in.png')
   await page.get_by_role('button',name='Marcar como leída').click()
   await page.get_by_role('button',name='Leída',exact=True).wait_for()
   await page.get_by_role('link',name='Decisiones pendientes').click()
   await page.get_by_role('heading',name='Decisiones empresariales').wait_for()
   assert await page.get_by_text('Sin valor · Pendiente',exact=True).count()==24
   await page.get_by_role('link',name='Empleados',exact=True).click()
   await page.get_by_role('heading',name='Acceso no habilitado').wait_for()
   await page.screenshot(path='/tmp/browser/alfarh-phase1/access-denied.png')
   await page.get_by_role('button',name='Salir',exact=True).click()
   await page.wait_for_url('**/auth')
   await page.goto('http://localhost:8080/dashboard',wait_until='networkidle')
   assert page.url.endswith('/auth')
   await page.screenshot(path='/tmp/browser/alfarh-phase1/signed-out.png')
   mobile=await browser.new_context(viewport={'width':390,'height':844});mp=await mobile.new_page();await mp.goto('http://localhost:8080/auth',wait_until='networkidle')
   assert await mp.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await mp.screenshot(path='/tmp/browser/alfarh-phase1/mobile.png')
   assert not errors,'Runtime errors detected'
   checks.append('Browser: real employee sign-in, persisted notification, 24 null decisions, denial, logout, protected redirect, mobile fit; no runtime errors')
   await browser.close()
  Path('/tmp/browser/alfarh-phase1/results.json').write_text(json.dumps({'checks':checks,'count':len(checks)},indent=2))
  print('Verified checks:',len(checks))
 finally:
  for uid in ids: admin('DELETE','/auth/v1/admin/users/'+uid)
  print('Temporary QA accounts removed:',len(ids))
asyncio.run(main())
