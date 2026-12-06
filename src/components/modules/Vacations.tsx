import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FileText } from 'lucide-react';
import { generatePdf } from '@/lib/modules.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PageTitle, QueryFeedback, Section, DecisionBlockers, EmployeePicker, Field, Msg, selectCls, useAction, useIdentity, useOpQuery, newKey, download, stateLabel } from './kit';
import { SubmissionForm } from '@/components/real/DocumentSubmissions';
import { confirmAsk } from './dialogs';

type Req={id:string;startsOn:string;endsOn:string;days:number|null;state:string;reason:string|null;decisionReason:string|null;letter:boolean;signed:boolean;verified:boolean;history:Array<{from:string|null;to:string;at:string;reason:string|null}>};
type Bal={reconocidos:number;ajustes:number;disfrutados:number;compensados:number;reservados:number;saldo:number};
export function VacationsPage(){
  const me=useIdentity(); const isHR=me.roles.includes('rrhh'); const canDecide=isHR||me.roles.includes('jefe');
  const [emp,setEmp]=useState<string|null>(me.roles.length===1&&me.roles[0]==='empleado'?me.employeeId:null); const [label,setLabel]=useState('');
  const ov=useOpQuery(['vac',emp],{op:'vac.overview',employeeId:emp??'00000000-0000-0000-0000-000000000000'},!!emp);
  const queue=useOpQuery(['vacq'],{op:'vac.queue'},canDecide);
  const {act,msg,busy}=useAction(); const pdf=useServerFn(generatePdf); const [pmsg,setPmsg]=useState<{ok:boolean;text:string}|null>(null);
  const [form,setForm]=useState({from:'',to:'',reason:'',key:newKey(),exceptionId:''}); const [decision,setDecision]=useState<Record<string,string>>({});
  const bal=(ov.data?.ok?ov.data['balance']:null) as Bal|null; const reqs=(ov.data?.ok?ov.data['requests']:[]) as Req[];
  return <>
    <PageTitle code="M3 · HU-M3-01/02/03 · AC-05/06" title="Vacaciones">Saldo = reconocidos + ajustes autorizados − disfrutados − compensados − reservados por aprobaciones futuras, sin doble descuento.</PageTitle>
    {isHR&&<Section title="Ampliación anual de festivos"><form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();const year=Number(new FormData(e.currentTarget).get('year'));void act({op:'vac.extendHolidays',year},'Festivos nacionales del año cargados.');}}><Field id="holiday-year" label="Año"><Input id="holiday-year" name="year" type="number" min="1900" max="2200" required/></Field><Button disabled={busy}>Cargar festivos de Colombia</Button></form></Section>}
    <DecisionBlockers keys={['m3.calendar','m3.holidays','m3.accrual','m3.advances','m3.cancellation','m3.letter_template','m3.permissions_discount']}/>
    <Section title="Consulta de saldo"><EmployeePicker value={emp} onChange={(i,l)=>{setEmp(i);setLabel(l);}}/>
      {emp&&<QueryFeedback query={ov}/>}
      {emp&&ov.data&&!ov.data.ok&&<p role="alert" className="mt-3 text-sm text-destructive">{ov.data.error}</p>}
      {bal&&<><p className="mt-4 text-sm font-medium">{label}</p><dl className="mt-3 grid grid-cols-2 gap-px border bg-border sm:grid-cols-6">{([['Reconocidos',bal.reconocidos],['Ajustes',bal.ajustes],['Disfrutados',bal.disfrutados],['Compensados',bal.compensados],['Reservados',bal.reservados],['Saldo disponible',bal.saldo]] as const).map(([k,v])=><div key={k} className="bg-card p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-display text-2xl">{Number(v).toFixed(2)}</dd></div>)}</dl></>}
    </Section>
    {emp&&bal&&<Section title="Radicar solicitud">
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={e=>e.preventDefault()}>
        <Field id="vfrom" label="Desde"><Input id="vfrom" type="date" value={form.from} onChange={e=>setForm({...form,from:e.target.value})}/></Field>
        <Field id="vto" label="Hasta"><Input id="vto" type="date" value={form.to} onChange={e=>setForm({...form,to:e.target.value})}/></Field>
        <Field id="vreason" label="Observación"><Input id="vreason" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></Field>
        <Field id="vexception" label="Referencia de excepción RRHH aprobada (opcional)"><Input id="vexception" value={form.exceptionId} onChange={e=>setForm({...form,exceptionId:e.target.value})}/></Field><div className="flex flex-wrap gap-2 sm:col-span-3">
          <Button type="button" variant="outline" disabled={busy||!form.from||!form.to} onClick={async()=>{const r=await act({op:'vac.submit',employeeId:emp,from:form.from,to:form.to,reason:form.reason,draft:true,idempotencyKey:form.key,exceptionId:form.exceptionId||null},'Borrador guardado.');if(r?.ok)setForm({from:'',to:'',reason:'',key:newKey(),exceptionId:''});}}>Guardar borrador</Button>
          <Button type="button" disabled={busy||!form.from||!form.to} onClick={async()=>{const r=await act({op:'vac.submit',employeeId:emp,from:form.from,to:form.to,reason:form.reason,draft:false,idempotencyKey:form.key,exceptionId:form.exceptionId||null},'Solicitud radicada.');if(r?.ok)setForm({from:'',to:'',reason:'',key:newKey(),exceptionId:''});}}>Radicar</Button>
        </div></form><Msg m={msg}/>
    </Section>}
    {emp&&reqs.length>0&&<Section title="Solicitudes e historial"><Msg m={pmsg}/><ul className="divide-y border-y">{reqs.map(r=><li key={r.id} className="py-3 text-sm"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><p><span className="font-medium">{r.startsOn} → {r.endsOn}</span> · {r.days??'—'} días hábiles · <span className="font-medium">{stateLabel(r.state)}</span>{r.decisionReason&&<span className="text-muted-foreground"> · {r.decisionReason}</span>}</p>
        <div className="flex flex-wrap justify-end gap-1">
          {r.state==='borrador'&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>act({op:'vac.transition',requestId:r.id,action:'radicar',reason:null},'Solicitud radicada.')}>Radicar</Button>}
          {!['rechazada','cancelada','disfrutada'].includes(r.state)&&<Button size="sm" variant="ghost" disabled={busy} onClick={async()=>{if(await confirmAsk('¿Cancelar la solicitud?','Los días reservados se liberan según la política aprobada.','Cancelar solicitud',true))void act({op:'vac.transition',requestId:r.id,action:'cancelar',reason:'Cancelada por solicitante o RRHH'},'Solicitud cancelada.');}}>Cancelar</Button>}
          {['aprobada','disfrutada'].includes(r.state)&&<Button size="sm" variant="outline" onClick={async()=>{const x=await pdf({data:{kind:'vacation_letter',requestId:r.id}});if(x.ok)download(x.name,x.base64,'application/pdf');setPmsg({ok:x.ok,text:x.ok?'Carta generada: descárgala, fírmala manualmente y adjúntala desde esta solicitud.':x.error});}}><FileText/>Carta PDF</Button>}
          {isHR&&r.state==='aprobada'&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>act({op:'vac.transition',requestId:r.id,action:'disfrutar',reason:'Disfrute registrado'},'Disfrute registrado.')}>Registrar disfrute</Button>}
          {isHR&&r.letter&&!r.signed&&['aprobada','disfrutada'].includes(r.state)&&<LinkSignedLetter requestId={r.id} employeeId={emp}/>}
          {isHR&&r.signed&&!r.verified&&<Button size="sm" disabled={busy} onClick={()=>act({op:'vac.signed',requestId:r.id,versionId:null,verify:true},'Firma verificada por RRHH.')}>Verificar firma</Button>}
        </div></div>
        {me.roles.includes('empleado')&&r.letter&&!r.signed&&['aprobada','disfrutada'].includes(r.state)&&<details className="mt-3"><summary className="cursor-pointer font-medium">Adjuntar carta firmada</summary><SubmissionForm fixedKind="carta_vacaciones" resourceId={r.id}/></details>}
        <p className="mt-1 text-xs text-muted-foreground">Carta: {r.letter?'generada':'pendiente'} · Firmada: {r.signed?'cargada':'pendiente'} · Verificación RRHH: {r.verified?'sí':'pendiente'}</p>
        <ol className="mt-2 border-l pl-3 text-xs text-muted-foreground">{r.history.map((h,i)=><li key={i}>{h.at.slice(0,16).replace('T',' ')} · {h.from?stateLabel(h.from)+' → ':''}{stateLabel(h.to)}{h.reason?` · ${h.reason}`:''}</li>)}</ol>
      </li>)}</ul></Section>}
    {canDecide&&<Section title="Bandeja de aprobación"><QueryFeedback query={queue}/>{queue.data?.ok?((queue.data['items'] as Array<{id:string;employee:string;code:string;startsOn:string;endsOn:string;days:number;state:string}>).filter(q=>q.state!=='aprobada').length===0?<p className="text-sm text-muted-foreground">Sin solicitudes pendientes en tu alcance.</p>:
      <ul className="divide-y border-y">{(queue.data['items'] as Array<{id:string;employee:string;code:string;startsOn:string;endsOn:string;days:number;state:string}>).filter(q=>q.state!=='aprobada').map(q=><li key={q.id} className="grid gap-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_16rem_auto]"><p className="min-w-0">{q.code} · {q.employee}<br/><span className="text-muted-foreground">{q.startsOn} → {q.endsOn} · {q.days} días · {stateLabel(q.state)}</span></p>
        <Textarea aria-label="Motivo de la decisión" placeholder="Motivo (obligatorio)" rows={1} value={decision[q.id]??''} onChange={e=>setDecision({...decision,[q.id]:e.target.value})}/>
        <div className="flex gap-1"><Button size="sm" disabled={busy} onClick={async()=>{if(await confirmAsk('¿Aprobar y reservar los días?','La reserva descuenta del saldo disponible.','Aprobar'))void act({op:'vac.transition',requestId:q.id,action:'aprobar',reason:decision[q.id]??''},'Solicitud aprobada y días reservados.');}}>Aprobar</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>act({op:'vac.transition',requestId:q.id,action:'rechazar',reason:decision[q.id]??''},'Solicitud rechazada.')}>Rechazar</Button></div></li>)}</ul>):<p className="text-sm text-muted-foreground">{queue.data?.error}</p>}<Msg m={msg}/></Section>}
    {isHR&&emp&&<Movement employeeId={emp}/>}
    {isHR&&<Holidays/>}
  </>;
}
function Movement({employeeId}:{employeeId:string}){
  const {act,msg,busy}=useAction(); const [f,setF]=useState({kind:'ajuste',days:'',reason:''});
  return <Section title="Movimiento de saldo (RRHH)"><form className="grid gap-3 sm:grid-cols-4" onSubmit={async e=>{e.preventDefault();const r=await act({op:'vac.movement',employeeId,kind:f.kind as 'ajuste',days:Number(f.days),reason:f.reason},'Movimiento registrado.');if(r?.ok)setF({kind:'ajuste',days:'',reason:''});}}>
    <Field id="mkind" label="Tipo"><select id="mkind" className={selectCls} value={f.kind} onChange={e=>setF({...f,kind:e.target.value})}><option value="reconocido">Reconocido</option><option value="ajuste">Ajuste autorizado</option><option value="compensado">Compensado</option></select></Field>
    <Field id="mdays" label="Días"><Input id="mdays" type="number" step="0.5" value={f.days} onChange={e=>setF({...f,days:e.target.value})}/></Field>
    <Field id="mreason" label="Motivo y soporte"><Input id="mreason" value={f.reason} onChange={e=>setF({...f,reason:e.target.value})}/></Field>
    <div className="self-end"><Button disabled={busy||!f.days}>Registrar</Button></div></form><Msg m={msg}/><p className="mt-2 text-xs text-muted-foreground">Los movimientos son de solo anexión; los reconocimientos requieren la regla de acumulación aprobada.</p></Section>;
}
function Holidays(){
  const {act,msg,busy}=useAction(); const [d,setD]=useState(''); const [l,setL]=useState(''); const [items,setItems]=useState<Array<{day:string;label:string}>>([]);
  return <Section title="Calendario de festivos (RRHH)"><form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();const r=await act({op:'vac.holiday',day:d,label:l,remove:false},'Festivo guardado.');if(r?.ok)setItems(r['items'] as typeof items);}}><Input type="date" aria-label="Fecha" value={d} onChange={e=>setD(e.target.value)} className="w-44"/><Input aria-label="Descripción" placeholder="Descripción" value={l} onChange={e=>setL(e.target.value)} className="w-64"/><Button variant="outline" disabled={busy||!d||!l}>Agregar</Button></form><Msg m={msg}/>
    {items.length>0&&<ul className="mt-3 text-sm">{items.map(i=><li key={i.day}>{i.day} · {i.label}</li>)}</ul>}<p className="mt-2 text-xs text-muted-foreground">Festivos nacionales de Colombia registrados en el calendario autorizado.</p></Section>;
}

function LinkSignedLetter({requestId,employeeId}:{requestId:string;employeeId:string}){
 const {act,msg,busy}=useAction();const [show,setShow]=useState(false);const [version,setVersion]=useState('');const docs=useOpQuery(['signed-choices',employeeId],{op:'docs.list',employeeId},show);
 const items=(docs.data?.ok?docs.data['items']:[]) as Array<{title:string;purpose:string;state:string;versions:Array<{id:string;name:string;version:number}>}>;
 return <details open={show} onToggle={e=>setShow(e.currentTarget.open)} className="max-w-sm"><summary className="cursor-pointer text-sm text-primary">Vincular carta cargada</summary><div className="grid gap-2 p-2"><QueryFeedback query={docs}/><select aria-label="Carta firmada para esta solicitud" className={selectCls} value={version} onChange={e=>setVersion(e.target.value)}><option value="">Seleccionar carta</option>{items.filter(d=>d.purpose==='carta_vacaciones'&&d.state==='vigente').flatMap(d=>d.versions.map(v=><option key={v.id} value={v.id}>{d.title} · v{v.version} · {v.name}</option>))}</select><Button size="sm" disabled={busy||!version} onClick={async()=>{if(await confirmAsk('¿Vincular esta carta?','Comprueba que corresponde a la solicitud seleccionada.','Vincular'))await act({op:'vac.signed',requestId,versionId:version,verify:false},'Carta vinculada. Falta verificar la firma.');}}>Vincular</Button><Msg m={msg}/></div></details>;
}
