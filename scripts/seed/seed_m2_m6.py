"""Reproducible, idempotent synthetic seed for M2–M6 — to run ONLY after approvals and activation.

Rules (docs/MANUAL-TECNICO.md §Seed):
- Never invents business values: every section checks its required decisions and is skipped (reported as BLOCKED) when any is pending.
- Never runs while security.activation_evidence is pending (section gate 'activation').
- Deterministic: rows derive from employee codes with a fixed seed; reruns upsert by natural keys (no duplicates).
- Synthetic only: titles carry [SINTÉTICO]; PDFs are real files watermarked "DATOS SINTÉTICOS - SIN VALIDEZ"; no signatures are fabricated
  (signed vacation letters are NOT seeded; they require a real manual signature upload).
- Never sends e-mail: notifications created by use cases stay in the outbox as 'retenido' unless sender/channel are approved, and synthetic
  addresses are always skipped by the dispatcher.
Environment: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (never printed), SUPABASE_DB_URL. Usage: python3 scripts/seed/seed_m2_m6.py [--dry-run]
"""
import json, os, random, subprocess, sys, urllib.request, hashlib, datetime as dt

DRY='--dry-run' in sys.argv
SECTIONS={
  'm2_documents':['m2.allowed_formats','m2.max_file_size','m2.retention','m2.required_documents'],
  'm3_vacations':['m3.calendar','m3.holidays','m3.accrual','m3.cancellation','m3.letter_template'],
  'm4_novelties':['m4.catalog_rules','m4.overlap_rules'],
  'm5_performance':['m5.scale','m5.weights'],
  'm6_hours':['m6.scheduled_hours','m6.absence_eligibility'],
}
SEED_ACTOR='00000000-0000-0000-0000-00000000a5ed'  # fixed seed-only actor id, not a real account

def sql(q):
    out=subprocess.run(['psql',os.environ['SUPABASE_DB_URL'],'-Atc',f"select coalesce(json_agg(t),'[]') from ({q}) t"],capture_output=True,text=True,check=True).stdout
    return json.loads(out)
def exec_sql(q):
    if DRY: print('  [dry-run] '+q[:140]); return
    subprocess.run(['psql',os.environ['SUPABASE_DB_URL'],'-v','ON_ERROR_STOP=1','-qc',q],check=True)
def approved():
    return {r['key']:r['value'] for r in sql("select key,value from business_decisions where status='approved'")}

def synthetic_pdf(title:str, employee_code:str)->bytes:
    """Minimal valid PDF (no external libs) with a synthetic watermark line."""
    text=f"ALFA S.A.S. - {title} - Empleado {employee_code} - DATOS SINTETICOS - SIN VALIDEZ".replace('(','[').replace(')',']')
    stream=f"BT /F1 12 Tf 56 720 Td ({text}) Tj ET".encode()
    objs=[b"<< /Type /Catalog /Pages 2 0 R >>",b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
          b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
          b"<< /Length "+str(len(stream)).encode()+b" >>\nstream\n"+stream+b"\nendstream",b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out=b"%PDF-1.4\n"; offs=[]
    for i,o in enumerate(objs,1): offs.append(len(out)); out+=f"{i} 0 obj\n".encode()+o+b"\nendobj\n"
    x=len(out); out+=f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()+b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    return out+f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n".encode()

def upload(path:str,data:bytes):
    if DRY: return True
    req=urllib.request.Request(f"{os.environ['SUPABASE_URL']}/storage/v1/object/alfarh-private/{path}",data=data,method='POST',
        headers={'Authorization':'Bearer '+os.environ['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/pdf','x-upsert':'true'})
    with urllib.request.urlopen(req) as r: return r.status in (200,201)

def seed_m2(dec):
    """Required expedient documents for active synthetic employees, real watermarked PDFs, varied expiry relative to today."""
    if 'pdf' not in dec['m2.allowed_formats']['extensions']: print('  m2: pdf not in approved formats; skipped'); return
    rnd=random.Random(20261204)
    cats=sql("select id,code from catalogs where kind='expediente_type' and code = any(array[%s])"%','.join("'"+c.replace("'","")+"'" for c in dec['m2.required_documents']['catalog_codes']))
    emps=sql("select id,code from employees where synthetic and status='activo' and code not like 'QA-%' order by code")
    today=dt.date.today(); n=0
    for e in emps:
        for c in cats:
            if rnd.random()<0.15: continue  # some incomplete expedients so M6 integrity is not trivially 100 %
            title=f"[SINTÉTICO] {c['code']} {e['code']}"; pdf=synthetic_pdf(title,e['code'])
            if len(pdf)>dec['m2.max_file_size']['bytes']: continue
            expires=(today+dt.timedelta(days=rnd.choice([-5,6,14,29,60,365]))).isoformat()
            path=f"seed/{e['code']}/{c['code']}-v1.pdf"; sha=hashlib.sha256(pdf).hexdigest()
            exec_sql(f"""WITH d AS (INSERT INTO document_records(employee_id,catalog_id,title,classification,purpose,created_by)
              SELECT '{e['id']}','{c['id']}','{title}','confidencial','expediente','{SEED_ACTOR}' WHERE NOT EXISTS(SELECT 1 FROM document_records WHERE employee_id='{e['id']}' AND catalog_id='{c['id']}' AND title='{title}') RETURNING id)
              INSERT INTO document_versions(document_id,version,storage_path,expires_on,uploaded_by,original_name,mime_type,size_bytes,sha256,upload_state)
              SELECT id,1,'{path}','{expires}','{SEED_ACTOR}','{c['code']}.pdf','application/pdf',{len(pdf)},'{sha}','cargado' FROM d""")
            upload(path,pdf); n+=1
    print(f'  m2: {n} synthetic document versions ensured')

def main():
    act=sql("select status from business_decisions where key='security.activation_evidence'")
    if not act or act[0]['status']!='approved':
        print('BLOCKED activation: security.activation_evidence is pending; nothing is seeded.'); sys.exit(2)
    dec=approved(); ran=False
    for name,keys in SECTIONS.items():
        missing=[k for k in keys if k not in dec]
        if missing: print(f'BLOCKED {name}: pending {", ".join(missing)}'); continue
        print(f'RUN {name}')
        if name=='m2_documents': seed_m2(dec); ran=True
        else: print(f'  {name}: generator is defined in docs/MANUAL-TECNICO.md §Seed and must be implemented against the approved values before running.')
    employees=sql("select count(*) n from employees where synthetic and code not like 'QA-%'")[0]['n']
    assert employees==200, 'seed must preserve exactly 200 synthetic employees'
    print('done' if ran else 'no section ran')

if __name__=='__main__': main()
