import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, BellRing, FileText } from 'lucide-react';
import { uploadDocument, downloadDocument, generatePdf } from '@/lib/modules.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { SalaryCertificateAuthorization } from '@/components/real/SalaryCertificateAuthorization';
import { SubmissionsPanel } from '@/components/real/DocumentSubmissions';
import { EmployeeDocumentRequirements } from '@/components/real/DocumentRules';
import { PageTitle, QueryFeedback, Section, DecisionBlockers, EmployeePicker, Field, Msg, selectCls, useAction, useIdentity, useOpQuery, download } from './kit';

type Doc={id:string;title:string|null;type:string;classification:string;purpose:string;state:string;versions:Array<{id:string;version:number;expiresOn:string|null;name:string;size:number;createdAt:string;observations?:string|null}>};
export function DocumentsPage(){
  const me=useIdentity(); const isHR=me.roles.includes('rrhh');
  const [emp,setEmp]=useState<string|null>(me.roles.includes('empleado')?me.employeeId:null); const [label,setLabel]=useState('');
  const docs=useOpQuery(['docs',emp],{op:'docs.list',employeeId:emp??'00000000-0000-0000-0000-000000000000'},!!emp);
  const alerts=useOpQuery(['alerts'],{op:'docs.alerts'},isHR);
  const {act,msg,busy}=useAction(); const dl=useServerFn(downloadDocument); const pdf=useServerFn(generatePdf); const [dlMsg,setDlMsg]=useState<{ok:boolean;text:string}|null>(null);
  const items=(docs.data?.ok?docs.data['items']:[]) as Doc[];
  return <>
    <PageTitle code="M2 · HU-M2-01/02/03 · AC-03/04" title="Gestión documental">Expedientes con versiones privadas, alertas de vencimiento 30/15/7 días, certificados laborales y soportes administrativos. No se procesa nómina.</PageTitle>
    <DecisionBlockers keys={['m2.allowed_formats','m2.max_file_size','m2.retention','m2.certificate_template','m2.alert_recipients','m2.alert_timezone','m2.alert_calendar']}/>
    <Section title="Expediente"><EmployeePicker value={emp} onChange={(i,l)=>{setEmp(i);setLabel(l);}}/>
      {emp&&<div className="mt-5"><div className="mb-3 flex flex-wrap items-center gap-3"><p className="min-w-0 flex-1 truncate text-sm font-medium">{label}</p>{(isHR?[false,true]:[false]).map(salary=><Button key={String(salary)} variant="outline" onClick={async()=>{setDlMsg(null);try{const r=await pdf({data:{kind:'certificate',employeeId:emp,salary}});if(r.ok)download(r.name,r.base64,'application/pdf');setDlMsg({ok:r.ok,text:r.ok?'Certificado generado.':r.error});}catch{setDlMsg({ok:false,text:'No se pudo generar.'});}}}><FileText/>{salary?'Certificado laboral con salario':'Certificado laboral sin salario'}</Button>)}</div>
        <Msg m={dlMsg}/>{isHR&&<div className="mb-3 flex flex-wrap gap-2">{(["digital_card","termination_letter","exit_exam_letter"] as const).map((kind,i)=><Button key={kind} variant="outline" onClick={async()=>{try{const r=await pdf({data:{kind,employeeId:emp}});if(r.ok)download(r.name,r.base64,"application/pdf");setDlMsg({ok:r.ok,text:r.ok?"Documento generado. Revisa su contenido antes de firmar.":r.error});}catch{setDlMsg({ok:false,text:"No se pudo generar el documento."});}}}>{["Carnet digital","Carta de terminación de contrato","Carta para examen médico de egreso"][i]}</Button>)}</div>}
        {docs.isError?<QueryFeedback query={docs}/>:docs.isLoading?<p role="status" className="text-sm">Cargando…</p>:docs.data&&!docs.data.ok?<p role="alert" className="text-sm text-destructive">{docs.data.error}</p>:items.length===0?<p className="text-sm text-muted-foreground">No hay documentos de este empleado en tu alcance.</p>:
        <ul className="divide-y border-y">{items.map(d=><li key={d.id} className="py-3"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><p className="truncate font-medium">{d.title??d.type}</p><p className="text-xs text-muted-foreground">{d.type} · {d.classification} · {d.purpose} · {d.state}</p></div>{isHR&&d.state==='vigente'&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>act({op:'docs.retire',documentId:d.id},'Documento retirado (se conserva el historial).')}>Retirar</Button>}</div>
          <ul className="mt-2 grid gap-1">{d.versions.map(v=><li key={v.id} className="flex flex-wrap items-center gap-3 text-sm"><span className="font-mono">v{v.version}</span><span className="min-w-0 truncate">{v.name}</span><span className="text-xs text-muted-foreground">{v.observations&&isHR?`Observaciones: ${v.observations} · `:""}{v.expiresOn?`vence ${v.expiresOn}`:'sin vencimiento'}</span><Button size="sm" variant="outline" onClick={async()=>{try{const r=await dl({data:{versionId:v.id}});if(r.ok)download(r.name,r.base64,r.mime);else setDlMsg({ok:false,text:r.error});}catch{setDlMsg({ok:false,text:'No se pudo descargar el archivo. Revisa tu sesión e inténtalo de nuevo.'});}}}><Download/>Descargar</Button></li>)}</ul></li>)}</ul>}
        {isHR&&<SalaryCertificateAuthorization key={emp} employeeId={emp}/>}
        {isHR&&<UploadForm employeeId={emp} documents={items}/>}
        <EmployeeDocumentRequirements key={emp} employeeId={emp} canExcept={isHR}/>
      </div>}
    </Section>
    {(isHR||me.roles.includes('empleado'))&&<SubmissionsPanel isHR={isHR}/>}
    {isHR&&<DocTypes/>}
    {isHR&&<Section title="Alertas de vencimiento" aside={<Button variant="outline" disabled={busy} onClick={()=>act({op:'docs.runAlerts'},'Revisión de vencimientos ejecutada.')}><BellRing/>Ejecutar revisión</Button>}>
      <Msg m={msg}/><QueryFeedback query={alerts}/>
      {alerts.data?.ok?((alerts.data['items'] as Array<{id:string;milestone:number;dueOn:string;title:string|null;employee:string;version:number}>).length===0?<p className="text-sm text-muted-foreground">Sin alertas generadas.</p>:<ul className="divide-y border-y">{(alerts.data['items'] as Array<{id:string;milestone:number;dueOn:string;title:string|null;employee:string;version:number}>).map(a=><li key={a.id} className="py-2 text-sm">{a.employee} · {a.title} v{a.version} · hito {a.milestone} días · vence {a.dueOn}</li>)}</ul>):<p className="text-sm text-muted-foreground">{alerts.data?.error}</p>}
      <p className="mt-3 text-xs text-muted-foreground">Revisión manual disponible; programación automática no habilitada. Correo externo deshabilitado.</p>
    </Section>}
  </>;
}
function UploadForm({employeeId,documents}:{employeeId:string;documents:Doc[]}){
  const up=useServerFn(uploadDocument); const client=useQueryClient(); const cats=useOpQuery(['doctypes'],{op:'docs.types'});
  const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null); const [busy,setBusy]=useState(false);
  const docTypes=(cats.data?.ok?cats.data['items']:[]) as Array<{id:string;label:string;synthetic:boolean}>;
  return <form className="mt-6 grid gap-3 border p-4 sm:grid-cols-2" onSubmit={async e=>{e.preventDefault();const formElement=e.currentTarget;const f=new FormData(formElement);const file=f.get('file') as File|null;if(!file||!file.size){setMsg({ok:false,text:'Selecciona un archivo.'});return;}setBusy(true);setMsg(null);
    try{const buf=new Uint8Array(await file.arrayBuffer());let bin='';for(let i=0;i<buf.length;i+=0x8000)bin+=String.fromCharCode(...buf.subarray(i,i+0x8000));
      const docId=String(f.get('documentId')||'')||null;
      const fileName=file.name.toLowerCase().startsWith('ficticio-')?file.name:`FICTICIO-${file.name}`;
      const r=await up({data:{employeeId,documentId:docId,catalogId:docId?null:(String(f.get('catalogId')||'')||null),title:String(f.get('title')),classification:f.get('classification') as 'confidencial',purpose:f.get('purpose') as 'expediente',expiresOn:String(f.get('expiresOn')||'')||null,fileName,mime:file.type||'application/octet-stream',base64:btoa(bin),observations:String(f.get('observations')??'').trim()||null}});
      setMsg({ok:r.ok,text:r.ok?'Versión cargada en almacenamiento privado.':r['error']==='academic_file_required'?'Solo se admiten archivos FICTICIO- vinculados a fichas sintéticas.':String(r['error']??'No se pudo cargar.')});if(r.ok){formElement.reset();await client.invalidateQueries({queryKey:['mod']});}}catch{setMsg({ok:false,text:'Archivo o datos inválidos.'});}finally{setBusy(false);}}}>
    <h3 className="font-medium sm:col-span-2"><FileUp className="mr-2 inline h-4 w-4"/>Cargar documento o nueva versión</h3>
    <p className="text-xs text-muted-foreground sm:col-span-2">Versión Beta: no cargues información de personas reales.</p>
    <Field id="documentId" label="Documento existente (nueva versión)"><select id="documentId" name="documentId" className={selectCls}><option value="">— Nuevo documento —</option>{documents.filter(d=>d.state==='vigente').map(d=><option key={d.id} value={d.id}>{d.title??d.type}</option>)}</select></Field>
    <Field id="catalogId" label="Tipo documental"><select id="catalogId" name="catalogId" className={selectCls}><option value="">—</option>{docTypes.map(c=><option key={c.id} value={c.id}>{c.label}{c.synthetic?' (prueba)':''}</option>)}</select></Field>
    <Field id="title" label="Título"><Input id="title" name="title" required minLength={3} maxLength={160}/></Field>
    <Field id="classification" label="Clasificación"><select id="classification" name="classification" className={selectCls}><option value="confidencial">Confidencial</option><option value="restringido">Restringido</option><option value="interno">Interno (visible a jefatura)</option></select></Field>
    <Field id="purpose" label="Propósito"><select id="purpose" name="purpose" className={selectCls}><option value="expediente">Expediente</option><option value="soporte_administrativo">Soporte administrativo / carta firmada</option><option value="desprendible">Desprendible de nómina cargado</option><option value="carta_vacaciones">Carta de vacaciones firmada</option><option value="soporte_novedad">Soporte de novedad</option><option value="certificado">Certificado</option></select></Field>
    <Field id="expiresOn" label="Vencimiento (opcional)"><Input id="expiresOn" name="expiresOn" type="date"/></Field>
    <Field id="observations" label="Observaciones (opcional)"><Input id="observations" name="observations" maxLength={500}/></Field><Field id="file" label="Archivo"><Input id="file" name="file" type="file" required/></Field>
    <div className="sm:col-span-2"><Button disabled={busy}>Cargar</Button><Msg m={msg}/></div>
  </form>;
}

function DocTypes(){
  const types=useOpQuery(['doctypes'],{op:'docs.types'}); const {act,msg,busy}=useAction(); const [code,setCode]=useState(''); const [label,setLabel]=useState('');
  const items=(types.data?.ok?types.data['items']:[]) as Array<{id:string;code:string;label:string}>;
  return <Section title="Tipos documentales del expediente"><p className="mb-3 text-sm text-muted-foreground">Configurados por RRHH; no se crea ningún tipo por defecto.</p>
    {items.length>0&&<ul className="mb-3 flex flex-wrap gap-2">{items.map(t=><li key={t.id} className="border px-2 py-1 text-xs"><span className="font-mono">{t.code}</span> {t.label}</li>)}</ul>}
    <form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();const r=await act({op:'docs.saveType',code:code.toUpperCase(),label},'Tipo documental guardado.');if(r?.ok){setCode('');setLabel('');}}}><Input aria-label="Código" placeholder="CÓDIGO" value={code} onChange={e=>setCode(e.target.value)} className="w-36"/><Input aria-label="Nombre" placeholder="Nombre del tipo" value={label} onChange={e=>setLabel(e.target.value)} className="w-64"/><Button disabled={busy} variant="outline">Guardar tipo</Button></form><Msg m={msg}/></Section>;
}