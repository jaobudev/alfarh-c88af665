"""Controlled OFFLINE feeding authorized by Jair Otero, 04/12/2026.
No database connection string, database writes, Auth accounts, public endpoint, or e-mail.
Uploads private deterministic PDFs first; data statements are applied ONLY through the
Lovable Cloud data-write tool using academic_data.sql. Descriptive reads use its read tool.
Environment: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (never logged).
Usage: python3 scripts/seed/seed_m2_m6.py --upload-private-files
Without that explicit option, prints the local manifest counts and makes no requests.
The operator must confirm all 24 database decisions match the approved JSON before applying SQL.
"""
import base64
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import sys
import urllib.request
import urllib.error
import requests

BATCH='a1fa0000-2026-4000-8000-000000000004'
ROOT=Path(__file__).resolve().parents[2]
VALUES=json.loads((ROOT/'docs/decisiones-academicas-2026-12-04.json').read_text())

def contract(code):
    n=int(code[-3:])
    return ('PRESTACION_SERVICIOS' if n%20==0 else 'APRENDIZAJE' if n%20==19 else
            'OBRA_LABOR' if n%10==8 else 'FIJO' if n%5==0 else 'INDEFINIDO')

def pdf(title,code):
    lines=['ALFA S.A.S. - REFERENCIA ACADEMICA',f'Ficha sintetica: {code}',f'Tipo documental: {title}',
           'DATOS SINTETICOS - SIN VALIDEZ','Documento generado para alimentacion academica autorizada.',
           'No acredita afiliacion, contrato, firma ni aprobacion humana.',
           'No contiene salarios ni informacion clinica.']
    stream=('BT /F1 11 Tf 48 744 Td '+''.join('('+s.replace('(','[').replace(')',']')+') Tj 0 -24 Td ' for s in lines)+'ET').encode('ascii')
    objs=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
          b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
          b'<< /Length '+str(len(stream)).encode()+b' >>\nstream\n'+stream+b'\nendstream',
          b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    out=b'%PDF-1.4\n';offsets=[]
    for i,obj in enumerate(objs,1):
        offsets.append(len(out));out+=f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n'
    x=len(out);out+=f'xref\n0 {len(objs)+1}\n0000000000 65535 f \n'.encode()
    out+=b''.join(f'{o:010d} 00000 n \n'.encode() for o in offsets)
    return out+f'trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n'.encode()

def manifest():
    eligible=VALUES['m3.accrual']['eligible_contract_codes']
    for n in range(1,201):
        code=f'ALFA-{n:03}'
        types=['IDENTIFICACION','CONTRATO','EPS','ARL']+(['PENSION'] if contract(code) in eligible else [])
        for typ in types:
            path=f'academic/20261204/{code}/{typ}-v1.pdf';data=pdf(typ,code)
            yield path,data,{'seed_batch_id':BATCH,'sha256':hashlib.sha256(data).hexdigest(),'synthetic':True,'employee_code':code,'catalog_code':typ,'bytes':len(data)}

def upload(item):
    path,data,meta=item
    if len(data)>VALUES['m2.max_file_size']['bytes']:return False
    key=os.environ['SUPABASE_SERVICE_ROLE_KEY'];url=os.environ['SUPABASE_URL'].rstrip('/')
    # Opaque keys belong in apikey, never in a JWT bearer header.
    headers={'apikey':key,'Content-Type':'application/pdf','x-upsert':'true',
             'x-metadata':base64.b64encode(json.dumps(meta,separators=(',',':')).encode()).decode()}
    if not key.startswith('sb_'):headers['Authorization']='Bearer '+key
    for attempt in range(3):
        try:
            # Managed backend is sandbox-local; use the direct administrative transport.
            session=requests.Session();session.trust_env=False
            with session.post(url+'/storage/v1/object/alfarh-private/'+path,data=data,headers=headers,timeout=45) as response:
                if response.status_code in (200,201):return True
        except (requests.RequestException,TimeoutError):pass
    return False

def main():
    items=list(manifest())
    print(f'Manifiesto determinista: {len(items)} PDF privados, 200 fichas; sin firmas ni salarios.')
    if '--upload-private-files' not in sys.argv:
        print('Sin escrituras. SQL administrativo listo en scripts/seed/academic_data.sql.');return
    if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_SERVICE_ROLE_KEY'):
        print('BLOQUEADO: credencial administrativa de almacenamiento no disponible.');sys.exit(2)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=list(pool.map(upload,items))
    succeeded=sum(results);print(f'Cargas privadas confirmadas: {succeeded}/{len(items)}. No se escribieron metadatos de aplicación.')
    report={'batch':BATCH,'planned':len(items),'uploaded':succeeded,'failed':len(items)-succeeded,'database_rows_written':False}
    Path('/tmp/alfarh-seed-upload-report.json').write_text(json.dumps(report)+'\n')
    if succeeded!=len(items):sys.exit(3)
    print('Aplicar academic_data.sql mediante herramienta administrativa; solo enlaza objetos existentes con hash/tamaño confirmado.')

if __name__=='__main__':main()
