"""SEG-01/SEG-02 evidence: what managed Auth itself enforces when called directly (bypassing the app).
Creates one temporary QA account, never prints credentials, deletes it at the end.
Reports facts; a FAIL here is a platform gap, not an app failure."""
import os, secrets, requests
BASE=os.environ['SUPABASE_URL'].rstrip('/'); KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']; PUB=os.environ['SUPABASE_PUBLISHABLE_KEY']
ADMIN={'apikey':KEY,'Content-Type':'application/json','User-Agent':'alfarh-qa'}
if not KEY.startswith('sb_'): ADMIN['Authorization']='Bearer '+KEY
H={'apikey':PUB,'Content-Type':'application/json'}
email=f'qa-auth-{secrets.token_hex(4)}@alfarh.invalid'; pw=secrets.token_urlsafe(24)
uid=requests.post(BASE+'/auth/v1/admin/users',headers=ADMIN,json={'email':email,'password':pw,'email_confirm':True},timeout=30).json()['id']
res={}
import string,random
P11=''.join(random.choice(string.ascii_lowercase) for _ in range(11)); P12=''.join(random.choice(string.ascii_lowercase) for _ in range(12))
try:
    tok=lambda p:requests.post(BASE+'/auth/v1/token?grant_type=password',headers=H,json={'email':email,'password':p},timeout=30)
    t=tok(pw).json()['access_token']
    r=requests.put(BASE+'/auth/v1/user',headers={**H,'Authorization':'Bearer '+t},json={'password':P11},timeout=30)
    res['(dato) respuesta 11']=r.status_code,(r.json().get('error_code') if not r.ok else '')
    res['SEG-01 Auth rechaza contraseña de 11 caracteres por endpoint directo']=not r.ok
    if r.ok: pw=P11
    r12=requests.put(BASE+'/auth/v1/user',headers={**H,'Authorization':'Bearer '+t},json={'password':P12,'current_password':pw},timeout=30)
    res['(dato) respuesta 12']=r12.status_code,(r12.json().get('error_code') if not r12.ok else '')
    res['(dato) Auth acepta 12 caracteres sin composición']=r12.ok
    if r12.ok: pw=P12
    codes=[tok('incorrecta-'+secrets.token_hex(4)).status_code for _ in range(6)]
    r=tok(pw)
    res['SEG-02 Auth bloquea el login directo tras 5 fallos']=not r.ok
    res['(dato) estados HTTP de los 6 fallos']=codes
    if r.ok:
        t=r.json()['access_token']; hh={**H,'Authorization':'Bearer '+t}
        s=requests.post(BASE+'/rest/v1/rpc/app_session_state',headers=hh,json={'_touch':False},timeout=30)
        res['Mitigación: token directo no obtiene sesión de aplicación']=s.ok and s.json()!='valid'
        d=requests.post(BASE+'/rest/v1/rpc/m1_search_employees',headers=hh,json={'_search':'','_site':'','_area':'','_status':'','_contract':'','_page':1,'_page_size':25},timeout=30)
        res['Mitigación: token directo sin datos laborales']=d.ok and d.json().get('denied') is True
finally:
    requests.delete(BASE+'/auth/v1/admin/users/'+uid,headers=ADMIN,timeout=30)
for k,v in res.items(): print(k,'=>',v)
print('Cuenta QA eliminada')
