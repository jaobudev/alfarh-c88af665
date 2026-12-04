import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { PageTitle, Section, DecisionBlockers, EmployeePicker, Field, Msg, selectCls, useAction, useIdentity, useOpQuery, newKey, stateLabel } from './kit';
import { ask, confirmAsk } from './dialogs';
import { NoveltySupport, NoveltyDailyHours } from './NoveltyDetails';

type NType={id:string;code:string;label:string;category:string;requiresSupport:boolean;health:boolean;requiredFields:string[];countsAbsence:boolean;active:boolean};
type Nov={id:string;employeeId:string;employee:string;code:string;type:string;category:string;startsOn:string;endsOn:string;hours:number;state:string;hasSupport:boolean;health:{reference:string;issuer:string}|null;history:Array<{action:string;to:string|null;fields:string[];reason:string|null;at:string}>};
const CATS={remunerado:'Permiso remunerado',no_remunerado:'Permiso no remunerado',ausencia:'Ausencia',incapacidad:'Incapacidad'} as const;
export function NoveltiesPage(){
  const me=useIdentity(); const isHR=me.roles.includes('rrhh'); const canDecide=isHR||me.roles.includes('jefe');
  const types=useOpQuery(['ntypes'],{op:'nov.types'}); const [emp,setEmp]=useState<string|null>(null);
  const list=useOpQuery(['nov',emp,canDecide],{op:'nov.list',employeeId:emp},!!emp||canDecide);
  const {act,msg,busy}=useAction(); const [f,setF]=useState({typeId:'',from:'',to:'',hours:'',details:{} as Record<string,string>,ref:'',issuer:'',key:newKey()}); const [why,setWhy]=useState<Record<string,string>>({});
  const tlist=(types.data?.ok?types.data['items']:[]) as NType[]; const sel=tlist.find(t=>t.id===f.typeId); const items=(list.data?.ok?list.data['items']:[]) as Nov[];
  return <>
    <PageTitle code="M4 · HU-M4-01/02/03 · AC-07/08" title="Permisos, ausencias e incapacidades">Radicación con soportes y campos por tipo, aprobación con motivo, correcciones trazables y bloqueo de duplicados y solapamientos. Las incapacidades guardan solo referencia administrativa, sin contenido clínico.</PageTitle>
    <DecisionBlockers keys={['m4.catalog_rules','m4.overlap_rules','m3.permissions_discount']}/>
    {isHR&&<TypeEditor types={tlist}/>}
    <Section title="Radicar novedad"><EmployeePicker value={emp} onChange={i=>setEmp(i)}/>
      {emp&&<form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={async e=>{e.preventDefault();const r=await act({op:'nov.submit',employeeId:emp,typeId:f.typeId,from:f.from,to:f.to,hours:Number(f.hours),details:f.details,health:sel?.health?{certificateReference:f.ref,issuer:f.issuer}:null,idempotencyKey:f.key,exceptionId:null},'Novedad radicada.');if(r?.ok)setF({typeId:'',from:'',to:'',hours:'',details:{},ref:'',issuer:'',key:newKey()});}}>
        <Field id="ntype" label="Tipo"><select id="ntype" className={selectCls} value={f.typeId} onChange={e=>setF({...f,typeId:e.target.value})}><option value="">—</option>{tlist.filter(t=>t.active).map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
        <Field id="nfrom" label="Desde"><Input id="nfrom" type="date" value={f.from} onChange={e=>setF({...f,from:e.target.value})}/></Field>
        <Field id="nto" label="Hasta"><Input id="nto" type="date" value={f.to} onChange={e=>setF({...f,to:e.target.value})}/></Field>
        <Field id="nhours" label="Horas (explícitas para ausentismo)"><Input id="nhours" type="number" step="0.25" min="0.25" value={f.hours} onChange={e=>setF({...f,hours:e.target.value})}/></Field>
        {sel?.requiredFields.map(k=><Field key={k} id={'nf-'+k} label={k.replace(/_/g,' ')}><Input id={'nf-'+k} value={f.details[k]??''} onChange={e=>setF({...f,details:{...f.details,[k]:e.target.value}})}/></Field>)}
        {sel?.health&&<><Field id="nref" label="Referencia del certificado (sin diagnóstico)"><Input id="nref" value={f.ref} onChange={e=>setF({...f,ref:e.target.value})}/></Field><Field id="niss" label="Entidad emisora"><Input id="niss" value={f.issuer} onChange={e=>setF({...f,issuer:e.target.value})}/></Field></>}
        {sel?.requiresSupport&&<p className="text-xs text-muted-foreground sm:col-span-4">Este tipo exige soporte: RRHH lo carga en Gestión documental (propósito "Soporte de novedad") y lo vincula por corrección antes de aprobar.</p>}
        <div className="sm:col-span-4"><Button disabled={busy||!f.typeId}>Radicar</Button></div></form>}
      <Msg m={msg}/></Section>
    <Section title={emp?'Novedades del empleado':'Novedades en tu alcance'}>{list.data&&!list.data.ok?<p role="alert" className="text-sm text-destructive">{list.data.error}</p>:items.length===0?<p className="text-sm text-muted-foreground">Sin novedades.</p>:
      <ul className="divide-y border-y">{items.map(n=><li key={n.id} className="py-3 text-sm"><div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_16rem_auto]"><p className="min-w-0">{n.code} · {n.employee} · <span className="font-medium">{n.type}</span><br/><span className="text-muted-foreground">{n.startsOn} → {n.endsOn} · {n.hours} h · {stateLabel(n.state)} · soporte {n.hasSupport?'sí':'no'}{n.health?` · ref. ${n.health.reference} (${n.health.issuer})`:''}</span></p>
        {canDecide&&['radicada','en_aprobacion'].includes(n.state)?<Input aria-label="Motivo" placeholder="Motivo (obligatorio)" value={why[n.id]??''} onChange={e=>setWhy({...why,[n.id]:e.target.value})}/>:<span/>}
        <div className="flex flex-wrap gap-1">{canDecide&&['radicada','en_aprobacion'].includes(n.state)&&<><Button size="sm" disabled={busy} onClick={async()=>{if(await confirmAsk('¿Aprobar la novedad?',undefined,'Aprobar'))void act({op:'nov.transition',noveltyId:n.id,action:'aprobar',reason:why[n.id]??'',changes:null},'Novedad aprobada.');}}>Aprobar</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>act({op:'nov.transition',noveltyId:n.id,action:'rechazar',reason:why[n.id]??'',changes:null},'Novedad rechazada.')}>Rechazar</Button></>}
          {!['cancelada','rechazada'].includes(n.state)&&<Button size="sm" variant="ghost" disabled={busy} onClick={async()=>{if(await confirmAsk('¿Cancelar la novedad?','Quedará registrada como cancelada.','Cancelar novedad',true))void act({op:'nov.transition',noveltyId:n.id,action:'cancelar',reason:'Cancelación solicitada',changes:null},'Novedad cancelada.');}}>Cancelar</Button>}
          {isHR&&<Button size="sm" variant="ghost" disabled={busy} onClick={async()=>{const v=await ask({title:'Corregir horas',description:'La corrección queda en el historial con su motivo.',confirmLabel:'Registrar corrección',fields:[{id:'h',label:'Horas corregidas',kind:'number',min:0.5},{id:'r',label:'Motivo de la corrección',kind:'textarea',minLength:10}]});const h=v?.['h'],r=v?.['r'];if(h&&r)void act({op:'nov.transition',noveltyId:n.id,action:'corregir',reason:r,changes:{hours:Number(h)}},'Corrección registrada en el historial.');}}>Corregir horas</Button>}</div></div>
        {isHR&&<><NoveltySupport employeeId={n.employeeId} noveltyId={n.id}/>{n.startsOn!==n.endsOn&&<NoveltyDailyHours noveltyId={n.id} from={n.startsOn} to={n.endsOn} total={n.hours}/>}</>}
        <ol className="mt-2 border-l pl-3 text-xs text-muted-foreground">{n.history.map((h,i)=><li key={i}>{h.at.slice(0,16).replace('T',' ')} · {h.action}{h.to?` → ${stateLabel(h.to)}`:''}{h.fields.length?` · campos: ${h.fields.join(', ')}`:''}{h.reason?` · ${h.reason}`:''}</li>)}</ol></li>)}</ul>}</Section>
  </>;
}
function TypeEditor({types}:{types:NType[]}){
  const {act,msg,busy}=useAction(); const [t,setT]=useState({code:'',label:'',category:'remunerado',requiresSupport:false,health:false,fields:'',countsAbsence:true,active:false});
  return <Section title="Catálogo de tipos (RRHH)">
    {types.length>0&&<ul className="mb-4 divide-y border-y text-sm">{types.map(x=><li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2"><span className="min-w-0">{x.code} · {x.label} · {CATS[x.category as keyof typeof CATS]} {x.requiresSupport?'· soporte':''} {x.health?'· salud segregada':''}</span><span className={x.active?'text-success':'text-muted-foreground'}>{x.active?'Activo':'Inactivo'}</span></li>)}</ul>}
    <form className="grid gap-3 sm:grid-cols-3" onSubmit={async e=>{e.preventDefault();const r=await act({op:'nov.saveType',typeId:null,type:{code:t.code.toUpperCase(),label:t.label,category:t.category as 'remunerado',requiresSupport:t.requiresSupport,health:t.health||t.category==='incapacidad',requiredFields:t.fields.split(',').map(s=>s.trim()).filter(Boolean),countsAbsence:t.countsAbsence,active:t.active}},'Tipo guardado.');if(r?.ok)setT({...t,code:'',label:''});}}>
      <Field id="tcode" label="Código"><Input id="tcode" value={t.code} onChange={e=>setT({...t,code:e.target.value})}/></Field>
      <Field id="tlabel" label="Nombre"><Input id="tlabel" value={t.label} onChange={e=>setT({...t,label:e.target.value})}/></Field>
      <Field id="tcat" label="Categoría"><select id="tcat" className={selectCls} value={t.category} onChange={e=>setT({...t,category:e.target.value})}>{Object.entries(CATS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
      <Field id="tfields" label="Campos obligatorios (separados por coma)"><Input id="tfields" placeholder="ej. motivo_administrativo" value={t.fields} onChange={e=>setT({...t,fields:e.target.value})}/></Field>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">{([['requiresSupport','Exige soporte'],['countsAbsence','Cuenta para ausentismo'],['active','Activo']] as const).map(([k,l])=><label key={k} className="flex items-center gap-2 text-sm"><Checkbox checked={t[k]} onCheckedChange={v=>setT({...t,[k]:v===true})}/>{l}</label>)}</div>
      <div className="sm:col-span-3"><Button variant="outline" disabled={busy}>Guardar tipo</Button></div></form><Msg m={msg}/>
    <p className="mt-2 text-xs text-muted-foreground">Los tipos solo pueden activarse cuando se apruebe el catálogo de reglas (m4.catalog_rules).</p></Section>;
}
