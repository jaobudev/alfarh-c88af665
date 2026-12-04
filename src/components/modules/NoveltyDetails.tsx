import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Msg, selectCls, useAction, useOpQuery } from './kit';

export function NoveltySupport({employeeId,noveltyId}:{employeeId:string;noveltyId:string}){
  const [open,setOpen]=useState(false);const [version,setVersion]=useState('');
  const {act,msg,busy}=useAction();const q=useOpQuery(['nov-support',employeeId],{op:'docs.list',employeeId},open);
  const docs=(q.data?.ok?q.data['items']:[]) as Array<{title:string;purpose:string;versions:Array<{id:string;version:number;name:string}>}>;
  return <div className="mt-3"><Button variant="outline" size="sm" onClick={()=>setOpen(!open)}>Vincular soporte privado</Button>{open&&<form className="mt-2 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void act({op:'nov.transition',noveltyId,action:'corregir',reason:'Vinculación de soporte administrativo privado',changes:{supportVersionId:version}},'Soporte privado vinculado con historial.');}}><select aria-label="Versión privada de soporte" className={selectCls} value={version} onChange={e=>setVersion(e.target.value)}><option value="">— Seleccionar versión —</option>{docs.filter(d=>d.purpose==='soporte_novedad').flatMap(d=>d.versions.map(v=><option key={v.id} value={v.id}>{d.title} · v{v.version} · {v.name}</option>))}</select><Button size="sm" disabled={busy||!version}>Vincular</Button><Msg m={msg}/></form>}</div>;
}

export function NoveltyDailyHours({noveltyId,from,to,total}:{noveltyId:string;from:string;to:string;total:number}){
  const [open,setOpen]=useState(false);const [values,setValues]=useState<Record<string,string>>({});const [reason,setReason]=useState('');const {act,msg,busy}=useAction();
  const dates:string[]=[];let d=new Date(from+'T12:00:00Z');const end=new Date(to+'T12:00:00Z');
  while(d<=end&&dates.length<366){dates.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1);}
  const sum=Object.values(values).reduce((a,v)=>a+Number(v||0),0);
  return <div className="mt-3"><Button variant="outline" size="sm" onClick={()=>setOpen(!open)}>Distribución diaria de horas</Button>{open&&<form className="mt-3 grid gap-3" onSubmit={e=>{e.preventDefault();void act({op:'nov.dailyHours',noveltyId,days:Object.entries(values).filter(([,v])=>v!=='').map(([day,hours])=>({day,hours:Number(hours)})),reason},'Distribución real registrada y auditada.');}}>
    <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-3">{dates.map(day=><Field key={day} id={'dh-'+noveltyId+day} label={day}><Input id={'dh-'+noveltyId+day} type="number" min="0" max="24" step="0.25" value={values[day]??''} onChange={e=>setValues({...values,[day]:e.target.value})}/></Field>)}</div>
    <Field id={'dh-reason-'+noveltyId} label="Fundamento de las horas reales"><Input id={'dh-reason-'+noveltyId} required minLength={10} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
    <p className="text-sm text-muted-foreground">Total distribuido: {sum} / {total} horas</p><Button disabled={busy||Math.abs(sum-total)>0.001||reason.length<10}>Registrar distribución</Button><Msg m={msg}/>
  </form>}</div>;
}