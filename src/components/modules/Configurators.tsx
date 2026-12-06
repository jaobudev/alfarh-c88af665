import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { buildDecisionValue, decisionFields } from '@/domain/modules';
import { dispatchEmailOutbox } from '@/lib/modules.functions';
import { Field, Msg, PageTitle, Section, selectCls, useAction, useDecisions, useIdentity, useOpQuery } from './kit';
import { confirmAsk } from './dialogs';
import { AccessDenied } from '@/components/real/Workspace';
import { DecisionRows } from './DecisionRows';

type Raw=Record<string,string|string[]|boolean>;
/** Typed form for one decision. Requires an evidence reference and an explicit confirmation before recording. */
export function DecisionForm({decisionKey,onDone}:{decisionKey:string;onDone:()=>void}){
  const fields=decisionFields[decisionKey]??[]; const [raw,setRaw]=useState<Raw>({}); const [evidence,setEvidence]=useState(''); const [err,setErr]=useState(''); const {act,msg,busy}=useAction();
  const set=(k:string,v:Raw[string])=>setRaw(r=>({...r,[k]:v}));
  return <form className="grid gap-4" onSubmit={async e=>{e.preventDefault(); setErr('');
    const parsed=buildDecisionValue(decisionKey,raw); if(!parsed?.success){ setErr(parsed?.error.issues[0]?'Revisa el campo «'+String(parsed.error.issues[0].path[0]??'valor')+'»: '+parsed.error.issues[0].message:'Valor inválido.'); return; }
    if(evidence.trim().length<10){ setErr('La referencia de evidencia debe tener al menos 10 caracteres.'); return; }
    if(!await confirmAsk('Registrar aprobación','Confirmas que este valor fue aprobado individualmente por la persona responsable y que la evidencia citada existe. Quedará en el historial con tu usuario.','Registrar aprobación')) return;
    const r=await act({op:'tr.decision',key:decisionKey,value:parsed.data,evidence:evidence.trim()},'Decisión registrada con historial.'); if(r?.ok){ setRaw({}); setEvidence(''); onDone(); } }}>
    {fields.map(f=>{ const id='df-'+f.name; const hint=f.hint&&<p className="text-xs text-muted-foreground">{f.hint}</p>;
      if(f.kind==='weights'||f.kind==='rules'||f.kind==='conditions') return <fieldset key={f.name} className="grid gap-2"><legend className="text-sm font-medium">{f.label}</legend><DecisionRows kind={f.kind} value={String(raw[f.name]??'[]')} onChange={v=>set(f.name,v)}/></fieldset>;
      if(f.kind==='bool') return <div key={f.name} className="flex items-center gap-2"><Checkbox id={id} checked={raw[f.name]===true} onCheckedChange={v=>set(f.name,v===true)}/><Label htmlFor={id}>{f.label}</Label></div>;
      if(f.kind==='multi') return <fieldset key={f.name} className="grid gap-2"><legend className="text-sm font-medium">{f.label}</legend><div className="flex flex-wrap gap-4">{f.options?.map(([v,l])=>{ const cur=(raw[f.name] as string[]|undefined)??[]; return <label key={v} className="flex items-center gap-2 text-sm"><Checkbox checked={cur.includes(v)} onCheckedChange={c=>set(f.name,c===true?[...cur,v]:cur.filter(x=>x!==v))}/>{l}</label>; })}</div></fieldset>;
      if(f.kind==='enum') return <Field key={f.name} id={id} label={f.label}><select id={id} className={selectCls} value={String(raw[f.name]??'')} onChange={e=>set(f.name,e.target.value)}><option value="">— Seleccionar —</option>{f.options?.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></Field>;
      if(f.kind==='textarea'||f.kind==='list') return <Field key={f.name} id={id} label={f.label}><Textarea id={id} rows={f.kind==='list'?4:3} value={String(raw[f.name]??'')} onChange={e=>set(f.name,e.target.value)}/>{hint}</Field>;
      return <Field key={f.name} id={id} label={f.label}><Input id={id} type={f.kind==='text'?'text':'number'} step={f.kind==='int'?1:'any'} value={String(raw[f.name]??'')} onChange={e=>set(f.name,e.target.value)}/>{hint}</Field>; })}
    <Field id="df-evidence" label="Referencia de evidencia de aprobación (acta, correo, radicado)"><Input id="df-evidence" value={evidence} onChange={e=>setEvidence(e.target.value)}/></Field>
    {err&&<p role="alert" className="text-sm text-destructive">{err}</p>}
    <div><Button disabled={busy}>Registrar aprobación</Button></div><Msg m={msg}/>
  </form>;
}

/** TI screen: scheduled job state, run history and e-mail outbox health. No labour content is shown. */
export function JobsPanel(){
  const me=useIdentity(); const isTI=me.roles.includes('ti'); const q=useOpQuery(['jobs'],{op:'tr.jobs',action:'overview'},isTI); const {act,msg,busy,setMsg}=useAction(); const dispatch=useServerFn(dispatchEmailOutbox);
  const ds=useDecisions(); const label=(k:string)=>ds.find(d=>d.key===k)?.label??k;
  if(!isTI) return <AccessDenied message="Solo TI administra tareas programadas y la integración de correo."/>;
  const d=q.data; type Job={code:string;label:string;enabled:boolean;missing:string[];requires:string[];maxAttempts:number}; type Run={job:string;runKey:string;trigger:string;status:string;attempts:number;created:number|null;error:string|null;startedAt:string};
  const jobs=(d?.ok?d['jobs']:[]) as Job[], runs=(d?.ok?d['runs']:[]) as Run[], outbox=(d?.ok?d['outbox']:{}) as Record<string,number>, errs=(d?.ok?d['outboxErrors']:[]) as Array<{event:string;status:string;attempts:number;error:string;at:string}>;
  return <>
    <PageTitle code="HU-M2-02 · HU-TR-06" title="Tareas programadas y correo">Revisión diaria aprobada a las 07:00 de Colombia. El punto de ejecución programada se prepara para integración; no hay programador activo. Se mantiene la ejecución manual autorizada. Correo externo deshabilitado.</PageTitle>
    {q.isLoading&&<p role="status" className="text-sm text-muted-foreground">Cargando estado…</p>}
    {q.isError||(d&&!d.ok)?<p role="alert" className="text-sm text-destructive">{d?.error??'No se pudo cargar el estado.'}</p>:null}
    <Section title="Tareas">{jobs.map(j=><div key={j.code} className="grid gap-3 border-y py-4 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><p className="font-medium">{j.label}</p><p className="font-mono text-xs text-muted-foreground">{j.code} · máx. {j.maxAttempts} intentos por día</p>
      <p className={'mt-1 text-sm '+(j.enabled?'text-success':'text-muted-foreground')}>{j.enabled?'Habilitada':'Deshabilitada'}</p>
      {j.missing.length>0&&<ul className="mt-2 list-disc pl-5 text-sm text-warning-foreground">{j.missing.map(m=><li key={m}>Pendiente: {label(m)}</li>)}</ul>}</div>
      <div className="flex flex-wrap items-start gap-2"><Button size="sm" variant={j.enabled?'outline':'default'} disabled={busy||(!j.enabled&&j.missing.length>0)} onClick={async()=>{ if(await confirmAsk(j.enabled?'¿Deshabilitar la tarea?':'¿Habilitar la tarea?','El cambio queda auditado.')) void act({op:'tr.jobs',action:j.enabled?'disable':'enable',code:j.code},'Estado actualizado.'); }}>{j.enabled?'Deshabilitar':'Habilitar'}</Button>
        <Button size="sm" variant="outline" disabled={busy||j.missing.length>0} onClick={()=>act({op:'tr.jobs',action:'run'},'Ejecución registrada.')}>Ejecutar ahora</Button></div></div>)}<Msg m={msg}/></Section>
    <Section title="Ejecuciones recientes">{runs.length===0?<p className="text-sm text-muted-foreground">Aún no hay ejecuciones.</p>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3">Día</th><th className="pr-3">Origen</th><th className="pr-3">Estado</th><th className="pr-3">Intentos</th><th className="pr-3">Alertas</th><th>Detalle</th></tr></thead><tbody>{runs.map(r=><tr key={r.job+r.runKey} className="border-b"><td className="py-2 pr-3 font-mono">{r.runKey}</td><td className="pr-3">{r.trigger}</td><td className="pr-3">{r.status}</td><td className="pr-3">{r.attempts}</td><td className="pr-3">{r.created??'—'}</td><td className="font-mono text-xs">{r.error??''}</td></tr>)}</tbody></table></div>}</Section>
    <Section title="Bandeja de correo saliente" aside={<Button size="sm" variant="outline" disabled={busy||!d?.['emailReady']} onClick={async()=>{ setMsg(null); try{ const r=await dispatch(); setMsg({ok:r.ok,text:r.ok?`Enviados ${r.sent}, omitidos ${r.skipped}, fallidos ${r.failed}.`:r.error}); await q.refetch(); }catch{ setMsg({ok:false,text:'No se pudo procesar la bandeja.'}); } }}>Procesar bandeja</Button>}>
      <p className="mb-3 text-sm text-muted-foreground">{d?.['emailReady']?'Remitente y canal autorizados. El envío requiere además un proveedor verificado en el servidor.':'Correo externo deshabilitado. La bandeja se conserva retenida; los avisos internos no requieren correo.'} Las direcciones de prueba o reservadas nunca se contactan.</p>
      <dl className="grid grid-cols-3 gap-3 sm:grid-cols-6">{['retenido','pendiente','enviando','enviado','fallido','omitido'].map(s=><div key={s} className="border-l-2 pl-3"><dt className="text-xs capitalize text-muted-foreground">{s}</dt><dd className="font-display text-2xl">{outbox[s]??0}</dd></div>)}</dl>
      {d?.['emailReady']?<Button className="mt-3" size="sm" variant="ghost" disabled={busy} onClick={()=>act({op:'tr.jobs',action:'release_held'},'Mensajes retenidos liberados.')}>Liberar retenidos</Button>:null}
      {errs.length>0&&<ul className="mt-4 divide-y border-y text-sm">{errs.map((e,i)=><li key={i} className="py-2"><span className="font-mono text-xs">{e.at.slice(0,16)}</span> · {e.event} · {e.status} · {e.attempts} intentos · <span className="text-destructive">{e.error}</span></li>)}</ul>}</Section>
  </>;
}
