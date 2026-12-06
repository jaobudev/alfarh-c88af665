import {useState,useRef} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {receiveSubmission,listSubmissions,readSubmission,reviewSubmission} from '@/lib/document-submissions.functions';
import {submissionLabels,PrivatePdfPolicy,type SubmissionKind,type SubmissionRow} from '@/domain/document-submission';
import {Section,Field,Msg,QueryFeedback,selectCls,download} from '@/components/modules/kit';
import {ask} from '@/components/modules/dialogs';
type LinkKind='carta_vacaciones'|'soporte_novedad';
export function SubmissionForm({fixedKind,resourceId,onReceived}:{fixedKind?:LinkKind;resourceId?:string;onReceived?:()=>void}={}){
 const send=useServerFn(receiveSubmission);const cache=useQueryClient();const [kind,setKind]=useState<SubmissionKind>(fixedKind??'otro');const [file,setFile]=useState<File|null>(null);const [observations,setObservations]=useState('');const key=useRef(crypto.randomUUID());const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);const [confirmed,setConfirmed]=useState(false);const fileId='submission-file-'+(resourceId??'general');
 return <form className="mt-3 grid gap-3 rounded-lg border p-4" onSubmit={async e=>{
  e.preventDefault();if(busy||!file||!confirmed)return;setBusy(true);setMsg(null);try{const bytes=new Uint8Array(await file.arrayBuffer());if(!PrivatePdfPolicy.valid(bytes)){setMsg({ok:false,text:'El archivo debe ser un PDF válido de hasta 10 MiB.'});return;}
   let bin='';for(let i=0;i<bytes.length;i+=32768)bin+=String.fromCharCode(...bytes.subarray(i,i+32768));
   const r=await send({data:{key:key.current,kind,resourceId:resourceId??null,name:'FICTICIO-'+file.name.replace(/^ficticio-/i,''),observations,base64:btoa(bin)}});setMsg({ok:r.ok,text:r.ok?'Documento recibido, pendiente de revisión por RRHH.':r.error??'No se pudo completar.'});
   if(r.ok){key.current=crypto.randomUUID();setFile(null);setObservations('');setConfirmed(false);await cache.invalidateQueries({queryKey:['submissions']});await cache.invalidateQueries({queryKey:['notifications']});onReceived?.();}
  }catch{setMsg({ok:false,text:'No se confirmó la carga. Reintenta con el mismo archivo.'});}finally{setBusy(false);}
 }}>
 <p className="text-sm font-medium">{fixedKind?submissionLabels[fixedKind]:'Cargar documento'}</p>
 {!fixedKind&&<label className="grid gap-1 text-sm">Tipo<select className={selectCls} disabled={busy} value={kind} onChange={e=>{setKind(e.target.value as SubmissionKind);key.current=crypto.randomUUID();}}>{Object.entries(submissionLabels).filter(([k])=>k!=='carta_vacaciones'&&k!=='soporte_novedad').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
 <Field id={fileId} label="Archivo PDF (máximo 10 MiB)"><Input id={fileId} type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e=>{const f=e.target.files?.[0]??null;key.current=crypto.randomUUID();setFile(f);e.target.value='';}}/></Field>
 {file&&<p className="text-xs">{file.name}</p>}
 <Field id={fileId+'-obs'} label="Observaciones (opcional)"><Textarea id={fileId+'-obs'} value={observations} maxLength={500} disabled={busy} onChange={e=>{setObservations(e.target.value);key.current=crypto.randomUUID();}}/></Field>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>Confirmo que el documento contiene únicamente información ficticia, sin datos personales reales.</label>
 <p className="text-xs text-muted-foreground">No modifica documentos vigentes ni aprueba automáticamente el trámite. RRHH revisará el archivo.</p>
 <Button disabled={busy||!file||file.size>PrivatePdfPolicy.maxBytes||!confirmed}>{busy?'Cargando…':'Enviar a revisión'}</Button><Msg m={msg}/>
 </form>;
}
const states:Record<SubmissionRow['state'],string>={pendiente:'Carga sin confirmar',recibido:'Pendiente de revisión',fallido:'Carga fallida',aceptado:'Aceptado',rechazado:'Rechazado'};
export function SubmissionsPanel({isHR}:{isHR:boolean}){
 const list=useServerFn(listSubmissions);const read=useServerFn(readSubmission);const review=useServerFn(reviewSubmission);const cache=useQueryClient();const [page,setPage]=useState(1);const [state,setState]=useState<''|SubmissionRow['state']>(isHR?'recibido':'');const [busy,setBusy]=useState('');const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const q=useQuery({queryKey:['submissions',page,state],queryFn:()=>list({data:{page,state}}),retry:false});
 return <Section title={isHR?'Documentos recibidos para revisión':'Mis documentos enviados'}>
 {!isHR&&<SubmissionForm/>}<div className="my-3"><select aria-label="Estado de recepción" className={selectCls} value={state} onChange={e=>{setState(e.target.value as typeof state);setPage(1);}}><option value="">Todos los estados</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div><QueryFeedback query={q}/><Msg m={msg}/>
 {q.data&&<><ul className="divide-y border-y">{q.data.items.map(r=><li key={r.id} className="py-3 text-sm"><p className="font-medium">{submissionLabels[r.kind]} · {r.code} · {r.employee}</p><p>{r.name} · {states[r.state]}</p><p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString('es-CO')}{r.resourceId?' · Vinculado al trámite correspondiente':''}</p>{r.observations&&<p className="whitespace-pre-wrap">{r.observations}</p>}{r.reviewReason&&<p>Revisión: {r.reviewReason}</p>}
 <div className="mt-2 flex flex-wrap gap-2">{['recibido','aceptado','rechazado'].includes(r.state)&&<Button variant="outline" size="sm" disabled={!!busy} onClick={async()=>{setBusy(r.id);try{const x=await read({data:{id:r.id}});if(x.ok)download(x.name,x.base64,'application/pdf');else setMsg({ok:false,text:x.error});}catch{setMsg({ok:false,text:'No se pudo descargar.'});}finally{setBusy('');}}}>Descargar para revisar</Button>}
 {isHR&&r.state==='recibido'&&([true,false] as const).map(accept=><Button key={String(accept)} variant={accept?'default':'outline'} size="sm" disabled={!!busy} onClick={async()=>{const v=await ask({title:accept?'Aceptar documento':'Rechazar documento',description:accept?'Confirma que revisaste el PDF. Se conservará como documento independiente; no reemplaza otros documentos.':'Explica el motivo al empleado.',confirmLabel:accept?'Aceptar':'Rechazar',fields:[{id:'reason',label:'Motivo de revisión',kind:'textarea',minLength:10}]});if(!v)return;setBusy(r.id);try{const x=await review({data:{id:r.id,accept,reason:v['reason']}});setMsg({ok:x.ok,text:x.ok?'Revisión registrada.':x.error??'No se pudo revisar.'});if(x.ok){await cache.invalidateQueries({queryKey:['submissions']});await cache.invalidateQueries({queryKey:['mod']});await cache.invalidateQueries({queryKey:['notifications']});}}catch{setMsg({ok:false,text:'No se confirmó la revisión.'});}finally{setBusy('');}}}>{accept?'Aceptar':'Rechazar'}</Button>)}</div></li>)}</ul>{!q.data.items.length&&<p className="py-3 text-sm text-muted-foreground">Sin documentos para este filtro.</p>}<div className="mt-3 flex items-center justify-between"><span className="text-xs">{q.data.total} registros · Página {page}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={page*20>=q.data.total} onClick={()=>setPage(page+1)}>Siguiente</Button></div></div></>}
 </Section>;
}
