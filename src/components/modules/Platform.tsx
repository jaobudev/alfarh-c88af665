import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { decisionValueSchemas } from '@/domain/modules';
import { PageTitle, Section, Field, Msg, selectCls, useAction, useDecisions, useIdentity, useOpQuery } from './kit';
import { AccessDenied } from '@/components/real/Workspace';

const ROLES=['ti','rrhh','jefe','empleado','direccion'] as const;
export function UsersAdmin(){
  const me=useIdentity(); const users=useOpQuery(['users'],{op:'tr.admin',action:'users',payload:{}},me.roles.includes('ti')); const {act,msg,busy}=useAction(); const [asg,setAsg]=useState({userId:'',employeeCode:''});
  if(!me.roles.includes('ti')) return <AccessDenied message="La administración de cuentas es exclusiva de TI."/>;
  const items=(users.data?.ok?users.data['items']:[]) as Array<{id:string;name:string;enabled:boolean;mustChange:boolean;linked:boolean;roles:string[]}>;
  return <><PageTitle code="HU-TR-02 · AT-02" title="Usuarios, roles y alcance">TI administra cuentas, roles y asignaciones sin acceso al contenido laboral. Nadie puede modificar sus propios roles. La creación de cuentas sigue el aprovisionamiento seguro de TI.</PageTitle>
    {users.data&&!users.data.ok&&<p role="alert" className="text-destructive">{users.data.error}</p>}
    <Section title="Cuentas"><Msg m={msg}/>{items.length===0?<p className="text-sm text-muted-foreground">Sin cuentas visibles.</p>:<ul className="divide-y border-y">{items.map(u=><li key={u.id} className="grid gap-2 py-3 text-sm lg:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><p className="font-medium">{u.name}</p><p className="font-mono text-xs text-muted-foreground">{u.id}</p><p className="text-xs text-muted-foreground">{u.enabled?'Acceso habilitado':'Acceso pendiente'} · {u.mustChange?'cambio inicial pendiente':'contraseña cambiada'} · {u.linked?'vinculada a ficha':'sin ficha'}</p></div>
      <div className="flex flex-wrap gap-1">{ROLES.map(r=>{const has=u.roles.includes(r);return <Button key={r} size="sm" variant={has?'default':'outline'} disabled={busy||u.id===me.id} onClick={()=>{if(confirm(`${has?'Quitar':'Otorgar'} rol ${r}?`))void act({op:'tr.admin',action:has?'revoke':'grant',payload:{userId:u.id,role:r}},'Rol actualizado.');}}>{r}</Button>;})}</div></li>)}</ul>}</Section>
    <Section title="Asignar empleado a jefatura"><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void act({op:'tr.admin',action:'assign',payload:asg},'Asignación registrada.');}}><select aria-label="Cuenta de jefatura" className={selectCls} value={asg.userId} onChange={e=>setAsg({...asg,userId:e.target.value})}><option value="">— Cuenta Jefatura —</option>{items.filter(u=>u.roles.includes('jefe')).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select><Input aria-label="Código del empleado" placeholder="Código del empleado" value={asg.employeeCode} onChange={e=>setAsg({...asg,employeeCode:e.target.value})} className="w-48"/><Button variant="outline" disabled={busy}>Asignar</Button></form></Section></>;
}
export function AuditPanel(){
  const me=useIdentity(); const isTI=me.roles.includes('ti');
  const audit=useOpQuery(['audit'],{op:'tr.admin',action:'audit',payload:{limit:200}},isTI); const sum=useOpQuery(['secsum'],{op:'tr.admin',action:'security_summary',payload:{}},isTI); const defects=useOpQuery(['defects'],{op:'tr.admin',action:'defects',payload:{}},isTI);
  const {act,msg,busy}=useAction(); const [d,setD]=useState({title:'',severity:'media'});
  if(!isTI) return <AccessDenied message="La auditoría técnica es exclusiva de TI."/>;
  const s=sum.data?.ok?sum.data:null;
  return <><PageTitle code="HU-TR-06 · AT-06" title="Auditoría y monitoreo de seguridad">Eventos técnicos de autenticación, consulta, descarga, edición, aprobación y exportación, sin contenido clínico ni valores sensibles.</PageTitle>
    {s&&<dl className="mb-6 grid gap-px border bg-border sm:grid-cols-4">{([['Denegaciones 24 h',s['denied24h']],['Bloqueos vigentes',s['lockouts']],['Sesiones activas',s['sessions']],['Defectos críticos/altos abiertos',s['openCriticalDefects']]] as const).map(([k,v])=><div key={k} className="bg-card p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-display text-2xl">{String(v)}</dd></div>)}</dl>}
    <Section title="Registro de defectos"><form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();const r=await act({op:'tr.admin',action:'defect',payload:d},'Defecto registrado.');if(r?.ok)setD({title:'',severity:'media'});}}><Input aria-label="Título del defecto" placeholder="Título" value={d.title} onChange={e=>setD({...d,title:e.target.value})} className="w-80"/><select aria-label="Severidad" className={selectCls} value={d.severity} onChange={e=>setD({...d,severity:e.target.value})}>{['critica','alta','media','baja'].map(x=><option key={x}>{x}</option>)}</select><Button variant="outline" disabled={busy}>Registrar</Button></form><Msg m={msg}/>
      <ul className="mt-3 divide-y border-y text-sm">{((defects.data?.ok?defects.data['items']:[]) as Array<{id:string;title:string;severity:string;state:string;acceptance:string|null}>).map(x=><li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2"><span className="min-w-0">{x.severity.toUpperCase()} · {x.title} · {x.state}{x.acceptance?` (aceptación: ${x.acceptance})`:''}</span>{x.state==='abierto'&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>act({op:'tr.admin',action:'defect',payload:{id:x.id,state:'corregido',acceptance:null}},'Defecto marcado como corregido.')}>Marcar corregido</Button>}</li>)}</ul></Section>
    <Section title="Eventos recientes"><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-2">Fecha</th><th className="p-2">Acción</th><th className="p-2">Recurso</th><th className="p-2">Resultado</th><th className="p-2">Actor</th></tr></thead><tbody>{((audit.data?.ok?audit.data['items']:[]) as Array<{id:number;actor:string|null;action:string;resource:string;outcome:string;at:string}>).map(a=><tr key={a.id} className="border-b"><td className="p-2 font-mono">{a.at.slice(0,19).replace('T',' ')}</td><td className="p-2">{a.action}</td><td className="p-2">{a.resource}</td><td className={'p-2 '+(a.outcome==='denied'?'text-destructive':'')}>{a.outcome}</td><td className="p-2 font-mono">{a.actor?.slice(0,8)??'—'}</td></tr>)}</tbody></table></div></Section></>;
}
export function ExceptionsPanel(){
  const me=useIdentity(); const allowed=me.roles.some(r=>['rrhh','jefe','direccion'].includes(r)); const list=useOpQuery(['exc'],{op:'tr.exceptions',action:'list',payload:{}},allowed); const {act,msg,busy}=useAction();
  const [f,setF]=useState({resource:'m3.balance',employeeCode:'',justification:''});
  if(!allowed) return <AccessDenied message="Las excepciones justificadas corresponden a RRHH, Jefatura y Dirección."/>;
  return <><PageTitle code="HU-TR-02 · M3/M4/M6" title="Excepciones justificadas">Toda excepción exige justificación escrita y aprobación de una persona distinta a quien la solicita; queda auditada y es de un solo uso.</PageTitle>
    <Section title="Solicitar"><form className="grid gap-2 sm:grid-cols-3" onSubmit={async e=>{e.preventDefault();const r=await act({op:'tr.exceptions',action:'request',payload:{resource:f.resource,justification:f.justification}},'Excepción solicitada.');if(r?.ok)setF({...f,justification:''});}}><select aria-label="Recurso" className={selectCls} value={f.resource} onChange={e=>setF({...f,resource:e.target.value})}><option value="m3.balance">Vacaciones: saldo</option><option value="m3.overlap">Vacaciones: solapamiento</option><option value="m4.overlap">Novedades: solapamiento</option><option value="m6.detail">Reportes: detalle para Dirección</option></select><Textarea aria-label="Justificación" placeholder="Justificación (mínimo 20 caracteres)" className="sm:col-span-2" value={f.justification} onChange={e=>setF({...f,justification:e.target.value})}/><div><Button variant="outline" disabled={busy}>Solicitar</Button></div></form><Msg m={msg}/></Section>
    <Section title="Registro"><ul className="divide-y border-y text-sm">{((list.data?.ok?list.data['items']:[]) as Array<{id:string;resource:string;employee:string|null;justification:string;state:string;mine:boolean;decisionReason:string|null}>).map(x=><li key={x.id} className="grid gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_auto]"><span className="min-w-0">{x.resource} · {x.state}{x.employee?` · ${x.employee}`:''}<br/><span className="text-muted-foreground">{x.justification}</span>{x.decisionReason&&<span className="text-muted-foreground"> · decisión: {x.decisionReason}</span>}</span>{me.roles.includes('rrhh')&&x.state==='solicitada'&&!x.mine&&<div className="flex gap-1"><Button size="sm" disabled={busy} onClick={()=>{const r=prompt('Motivo de aprobación');if(r)void act({op:'tr.exceptions',action:'approve',payload:{id:x.id,reason:r}},'Excepción aprobada.');}}>Aprobar</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>{const r=prompt('Motivo de rechazo');if(r)void act({op:'tr.exceptions',action:'reject',payload:{id:x.id,reason:r}},'Excepción rechazada.');}}>Rechazar</Button></div>}</li>)}</ul></Section></>;
}
/** Records a decision ONLY when an authorized owner approved it outside the app and the evidence reference exists. */
export function DecisionConfigurator(){
  const me=useIdentity(); const ds=useDecisions(); const {act,msg,busy}=useAction(); const [key,setKey]=useState(''); const [value,setValue]=useState(''); const [evidence,setEvidence]=useState('');
  const editable=ds.filter(d=>d.status!=='approved'&&decisionValueSchemas[d.key]&&((d.module==='TR'&&me.roles.includes('ti'))||(d.module!=='TR'&&me.roles.includes('rrhh'))));
  return <>
    <PageTitle code="DEC · Parámetros empresariales" title="Decisiones empresariales">Cada parámetro no documentado requiere aprobación individual previa. Sin valor aprobado, solo se bloquean las acciones que dependen de él.</PageTitle>
    <Section title="Estado"><div className="divide-y border-y">{ds.map(d=><div key={d.key} className="grid gap-2 py-3 sm:grid-cols-[5rem_minmax(0,1fr)_12rem]"><span className="font-mono text-xs text-primary">{d.module}</span><div className="min-w-0"><p className="text-sm font-medium">{d.label}</p><p className="font-mono text-xs text-muted-foreground">{d.key}</p>{d.status==='approved'&&d.value!==null&&<p className="mt-1 truncate font-mono text-xs">{JSON.stringify(d.value)}</p>}</div><span className={'text-sm '+(d.status==='approved'?'text-success':'text-warning-foreground')}>{d.status==='approved'?'Aprobada':'Sin valor · Pendiente'}</span></div>)}</div></Section>
    {editable.length>0&&<Section title="Registrar una aprobación documentada"><form className="grid gap-3" onSubmit={async e=>{e.preventDefault();let parsed:unknown;try{parsed=JSON.parse(value);}catch{return;}if(!confirm('Confirma que este valor fue aprobado individualmente por la persona responsable y que la referencia de evidencia existe.'))return;const r=await act({op:'tr.decision',key,value:parsed,evidence},'Decisión registrada con historial.');if(r?.ok){setValue('');setEvidence('');}}}>
      <Field id="dkey" label="Decisión"><select id="dkey" className={selectCls} value={key} onChange={e=>setKey(e.target.value)}><option value="">—</option>{editable.map(d=><option key={d.key} value={d.key}>{d.key} · {d.label}</option>)}</select></Field>
      <Field id="dval" label="Valor aprobado (JSON con la estructura requerida)"><Textarea id="dval" rows={4} className="font-mono text-xs" value={value} onChange={e=>setValue(e.target.value)}/></Field>
      <Field id="dev" label="Referencia de evidencia de aprobación (acta, correo, radicado)"><Input id="dev" value={evidence} onChange={e=>setEvidence(e.target.value)}/></Field>
      <div><Button disabled={busy||!key||!value||evidence.length<10}>Registrar aprobación</Button></div></form><Msg m={msg}/>
      <p className="mt-2 text-xs text-muted-foreground">Las decisiones de seguridad y la evidencia de activación no se registran desde aquí.</p></Section>}
  </>;
}
export function PermissionsMatrix(){
  const rows:Array<[string,string,string,string,string,string]>=[
    ['Fichas M1','—','Completo','Asignados (documento enmascarado)','Propia','Agregados'],
    ['Documentos M2','—','Completo','Clasificación "interno" de asignados','Propios','—'],
    ['Vacaciones M3','—','Completo y aprobación','Asignados y aprobación','Propias','—'],
    ['Novedades M4','—','Completo, salud segregada','Asignados y aprobación (sin salud)','Propias','—'],
    ['Desempeño M5','—','Configuración y cierre','Evaluaciones asignadas','Resultado propio publicado','Agregados publicados'],
    ['Reportes M6','—','Indicadores y detalle','—','—','Solo agregados'],
    ['Cuentas y roles','Administración técnica','—','—','—','—'],
    ['Auditoría técnica','Lectura','—','—','—','—'],
  ];
  return <><PageTitle code="HU-TR-02 · AT-02" title="Matriz de permisos">Denegación por defecto. Cada acción se valida en el servidor por identidad, rol, recurso y alcance; esta tabla describe lo que el servidor aplica.</PageTitle>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Recurso</th><th className="p-2">TI</th><th className="p-2">RRHH</th><th className="p-2">Jefatura</th><th className="p-2">Empleado</th><th className="p-2">Dirección</th></tr></thead><tbody>{rows.map(r=><tr key={r[0]} className="border-b">{r.map((c,i)=><td key={i} className={'p-2 '+(i===0?'font-medium':'')}>{c}</td>)}</tr>)}</tbody></table></div></>;
}
export function CatalogsPanel(){
  return <><PageTitle code="Catálogos" title="Catálogos parametrizables">Los catálogos se administran en el módulo que los usa, con auditoría.</PageTitle>
    <ul className="grid gap-3 sm:grid-cols-2">{([['/empleados','Sedes, áreas, cargos, contratos e identificación (M1)'],['/documentos','Tipos documentales del expediente (M2)'],['/vacaciones','Festivos (M3)'],['/novedades','Tipos de permiso, ausencia e incapacidad (M4)'],['/desempeno','Competencias y ponderaciones (M5)'],['/decisiones','Parámetros empresariales pendientes']] as const).map(([to,l])=><li key={to} className="border p-4"><Link to={to} className="text-primary underline-offset-4 hover:underline">{l}</Link></li>)}</ul></>;
}
