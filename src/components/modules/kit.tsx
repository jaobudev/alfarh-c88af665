import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState, type ReactNode } from 'react';
import { Lock, Search } from 'lucide-react';
import { runModule } from '@/lib/modules.functions';
import { searchEmployees } from '@/lib/employees.functions';
import { workspaceQuery } from '@/lib/workspace-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type R={ok:boolean;error?:string;decision?:string;[k:string]:unknown};
type OpInput=NonNullable<Parameters<typeof runModule>[0]>['data'];
export function useIdentity(){ return useSuspenseQuery(workspaceQuery).data.identity; }
export function useDecisions(){ return useSuspenseQuery(workspaceQuery).data.decisions; }
export function useRun(){ return useServerFn(runModule) as unknown as (a:{data:OpInput})=>Promise<R>; }
export function useOpQuery(key:unknown[],input:OpInput,enabled=true){ const run=useRun(); return useQuery({queryKey:['mod',...key],queryFn:()=>run({data:input}),enabled}); }
/** Runs a write, shows the server message and refreshes module data. */
export function useAction(){
  const run=useRun(); const client=useQueryClient(); const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null); const [busy,setBusy]=useState(false);
  async function act(input:OpInput,success='Operación registrada.'){ setBusy(true); setMsg(null); try{ const r=await run({data:input}); setMsg({ok:r.ok,text:r.ok?success:(r.error??'No se pudo completar.')}); if(r.ok){ await client.invalidateQueries({queryKey:['mod']}); await client.invalidateQueries({queryKey:['alfarh','workspace']}); await client.invalidateQueries({queryKey:['notifications']}); } return r; }catch{ setMsg({ok:false,text:'Datos inválidos o sesión expirada.'}); return null; } finally{ setBusy(false); } }
  return {act,msg,busy,setMsg};
}
export function Msg({m}:{m:{ok:boolean;text:string}|null}){ if(!m) return null; return <p role={m.ok?'status':'alert'} className={'mt-3 text-sm '+(m.ok?'text-success':'text-destructive')}>{m.text}</p>; }
export function PageTitle({title,children}:{code:string;title:string;children?:ReactNode}){ return <header className="mb-6"><h1 className="font-display text-3xl font-semibold text-institutional">{title}</h1>{children&&<p className="mt-2 max-w-3xl text-sm text-muted-foreground">{children}</p>}</header>; }
export function Section({title,children,aside}:{title:string;children:ReactNode;aside?:ReactNode}){ return <section className="mb-8 border-t pt-5"><div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="truncate font-display text-xl">{title}</h2>{aside}</div>{children}</section>; }
/** Lists the pending decisions that block actions of a module, so users know why an action is disabled. */
export function DecisionBlockers({keys}:{keys:string[]}){
  const ds=useDecisions().filter(d=>keys.includes(d.key)&&d.status!=='approved');
  if(!ds.length) return null;
  return <div className="mb-6 border-l-4 border-warning bg-warning/10 p-4 text-sm"><p className="flex items-center gap-2 font-medium"><Lock className="h-4 w-4"/>Acciones pendientes de autorización</p><ul className="mt-2 list-disc pl-5">{ds.map(d=><li key={d.key}>{d.label}</li>)}</ul></div>;
}
export function Field({label,children,id}:{label:string;children:ReactNode;id:string}){ return <div className="grid gap-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>; }
export const selectCls='h-9 rounded-md border bg-background px-3 text-sm';
export function newKey(){ return crypto.randomUUID().replace(/-/g,''); }
export function download(name:string,base64:string,mime='application/octet-stream'){ const bin=atob(base64); const bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i); const url=URL.createObjectURL(new Blob([bytes],{type:mime})); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); }
export function stateLabel(s:string){ return ({borrador:'Borrador',radicada:'Radicada',en_aprobacion:'En aprobación',aprobada:'Aprobada',rechazada:'Rechazada',cancelada:'Cancelada',disfrutada:'Disfrutada',activo:'Activo',cerrado:'Cerrado'} as Record<string,string>)[s]??s; }

/** Scope-aware employee selection: the employee role always works on its own record; RRHH/jefatura search within server-enforced scope. */
export function EmployeePicker({value,onChange}:{value:string|null;onChange:(id:string|null,label:string)=>void}){
  const me=useIdentity(); const canSearch=me.roles.some(r=>r==='rrhh'||r==='jefe'); const search=useServerFn(searchEmployees);
  const [q,setQ]=useState(''); const [applied,setApplied]=useState('');const [page,setPage]=useState(1);const [expanded,setExpanded]=useState(!value);
  const rows=useQuery({queryKey:['alfarh','employee-picker',applied,page],queryFn:()=>search({data:{search:applied,site:'',area:'',status:'',contract:'',page,pageSize:10}}),enabled:canSearch&&expanded});
  if(!canSearch){ return me.employeeId?<Button variant={value===me.employeeId?'default':'outline'} onClick={()=>onChange(me.employeeId,'Mi registro')}>Ver mi registro</Button>:<p className="text-sm text-muted-foreground">Tu cuenta no está vinculada a una ficha de empleado.</p>; }
  return <div className="max-w-xl"><div className="flex gap-2"><Input aria-label="Buscar por nombre, código o documento" placeholder="Nombre, código o documento" value={q} onChange={e=>setQ(e.target.value)}/><Button type="button" variant="outline" onClick={()=>{setApplied(q);setPage(1);setExpanded(true);}}><Search/>Buscar</Button>{me.employeeId&&<Button type="button" variant="ghost" onClick={()=>{onChange(me.employeeId,'Mi registro');setExpanded(false);}}>Mío</Button>}</div>{expanded&&<><QueryFeedback query={rows}/>{rows.data&&!rows.data.denied&&<><ul className="mt-2 max-h-64 overflow-y-auto divide-y border">{rows.data.rows.map(r=><li key={r.id}><Button type="button" variant="ghost" className="h-auto w-full justify-start rounded-none px-3 py-2 text-left whitespace-normal" onClick={()=>{onChange(r.id,`${r.code} · ${r.display_name}`);setExpanded(false);}}>{r.code} · {r.display_name}</Button></li>)}{rows.data.rows.length===0&&<li className="p-3 text-sm text-muted-foreground">Sin empleados para esta búsqueda.</li>}</ul><div className="mt-2 flex items-center justify-between text-xs"><span>{rows.data.total} empleados · Página {page}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={page*10>=rows.data.total} onClick={()=>setPage(page+1)}>Siguiente</Button></div></div></>}</>}</div>;
}

export function QueryFeedback({query}:{query:{isPending:boolean;isError:boolean;error:unknown;refetch:()=>unknown;data?:unknown}}){
  if(query.isPending)return <p role="status" className="py-3 text-sm text-muted-foreground">Consultando datos…</p>;
  const d=query.data as {ok?:boolean;denied?:boolean;error?:string}|undefined;
  if(query.isError||d?.ok===false||d?.denied)return <div role="alert" className="my-3 border-l-2 border-destructive pl-3"><p className="text-sm text-destructive">{d?.error??(query.error instanceof Error?query.error.message:'No se pudo consultar este recurso con tu sesión.')}</p><Button variant="outline" size="sm" className="mt-2" onClick={()=>void query.refetch()}>Reintentar</Button></div>;
  return null;
}