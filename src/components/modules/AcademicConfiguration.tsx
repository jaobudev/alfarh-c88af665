import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, Msg, Section, EmployeePicker, selectCls, useAction } from './kit';

export function DocumentApplicability({employeeId}:{employeeId:string}){
  const {act,msg,busy}=useAction();const [code,setCode]=useState<'EPS'|'ARL'|'PENSION'>('PENSION');const [applies,setApplies]=useState(false);const [evidence,setEvidence]=useState('');
  return <form className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-3" onSubmit={e=>{e.preventDefault();void act({op:'docs.applicability',employeeId,code,applicable:applies,evidence},'Aplicabilidad registrada con evidencia.');}}>
    <Field id="app-code" label="Aplicabilidad por vínculo"><select id="app-code" className={selectCls} value={code} onChange={e=>setCode(e.target.value as typeof code)}>{['PENSION','EPS','ARL'].map(c=><option key={c}>{c}</option>)}</select></Field>
    <label className="flex items-center gap-2 text-sm"><Checkbox checked={applies} onCheckedChange={v=>setApplies(v===true)}/>Aplica a esta ficha</label>
    <Field id="app-evidence" label="Fundamento individual"><Input id="app-evidence" required minLength={10} value={evidence} onChange={e=>setEvidence(e.target.value)}/></Field><Button disabled={busy||evidence.length<10}>Registrar aplicabilidad</Button><Msg m={msg}/>
  </form>;
}

export function SalaryAuthorization({employeeId}:{employeeId:string}){
  const {act,msg,busy}=useAction();const [f,setF]=useState({amount:'',currency:'',until:'',evidence:''});
  return <form className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void act({op:'docs.salaryAuthorization',employeeId,amount:Number(f.amount),currency:f.currency,until:f.until,evidence:f.evidence},'Autorización salarial individual registrada.');}}>
    <Field id="sal-amount" label="Salario verificado"><Input id="sal-amount" type="number" min="0.01" step="0.01" required value={f.amount} onChange={e=>setF({...f,amount:e.target.value})}/></Field>
    <Field id="sal-currency" label="Moneda (ISO)"><Input id="sal-currency" required maxLength={3} value={f.currency} onChange={e=>setF({...f,currency:e.target.value.toUpperCase()})}/></Field>
    <Field id="sal-until" label="Vigencia de autorización"><Input id="sal-until" type="date" required value={f.until} onChange={e=>setF({...f,until:e.target.value})}/></Field>
    <Field id="sal-evidence" label="Autorización y fuente salarial"><Input id="sal-evidence" required minLength={10} value={f.evidence} onChange={e=>setF({...f,evidence:e.target.value})}/></Field><Button disabled={busy}>Registrar autorización salarial</Button><Msg m={msg}/>
  </form>;
}

export function WorkScheduleForm(){
  const {act,msg,busy}=useAction();const [employeeId,setEmployeeId]=useState<string|null>(null);const [from,setFrom]=useState('');const [to,setTo]=useState('');const [hours,setHours]=useState('');const [days,setDays]=useState<Array<'1'|'2'|'3'|'4'|'5'|'6'|'7'>>([]);
  return <Section title="Jornadas particulares (RRHH)"><EmployeePicker value={employeeId} onChange={setEmployeeId}/><form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={e=>{e.preventDefault();if(employeeId)void act({op:'rep.schedule',employeeId,from,to:to||null,dailyHours:Number(hours),workdays:days},'Jornada particular registrada.');}}>
    <Field id="ws-from" label="Desde"><Input id="ws-from" type="date" required value={from} onChange={e=>setFrom(e.target.value)}/></Field><Field id="ws-to" label="Hasta (opcional)"><Input id="ws-to" type="date" value={to} onChange={e=>setTo(e.target.value)}/></Field><Field id="ws-hours" label="Horas diarias"><Input id="ws-hours" type="number" required min="0.01" max="24" step="0.01" value={hours} onChange={e=>setHours(e.target.value)}/></Field>
    <fieldset className="flex flex-wrap gap-3 sm:col-span-3"><legend className="mb-2 text-sm">Días de jornada</legend>{(['1','2','3','4','5','6','7'] as const).map((d,i)=><label key={d} className="flex items-center gap-1 text-sm"><Checkbox checked={days.includes(d)} onCheckedChange={v=>setDays(v===true?[...days,d]:days.filter(x=>x!==d))}/>{['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]}</label>)}</fieldset><Button disabled={busy||!employeeId||days.length===0}>Guardar jornada</Button><Msg m={msg}/>
  </form></Section>;
}