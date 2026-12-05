import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Search,ChevronLeft,ChevronRight } from 'lucide-react';
import { employeeChoices } from '@/lib/accounts.functions';
import { ROLE_LABELS,type AccountRow } from '@/domain/accounts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field,selectCls } from '@/components/modules/kit';

export type AccountFormValue={email:string;role:'rrhh'|'jefe'|'empleado'|'direccion';displayName:string;employeeCode:string|null;employeeId:string|null};
export function AccountForm({user,busy,onSubmit}:{user?:AccountRow;busy:boolean;onSubmit:(value:AccountFormValue)=>void}){
  const [form,setForm]=useState<AccountFormValue>({email:user?.email??'',role:user?.role&&user.role!=='ti'?user.role:'rrhh',displayName:user?.name??'',employeeCode:user?.employeeCode??null,employeeId:user?.employeeId??null});
  const [selected,setSelected]=useState(user?.employeeCode?`${user.employeeCode} · ${user.employeeName??''}`:'');
  const linked=form.role==='jefe'||form.role==='empleado';
  return <form className="grid gap-4" onSubmit={e=>{e.preventDefault();onSubmit(form);}}>
    <Field id="account-name" label="Nombre de la cuenta"><Input id="account-name" value={form.displayName} required maxLength={160} onChange={e=>setForm({...form,displayName:e.target.value})}/></Field>
    <Field id="account-email" label="Correo / identificador de acceso"><Input id="account-email" type="email" value={form.email} required readOnly={Boolean(user)} placeholder="rrhh@alfarh.invalid" onChange={e=>setForm({...form,email:e.target.value})}/></Field>
    <Field id="account-role" label="Rol"><select id="account-role" className={selectCls} value={form.role} onChange={e=>{const role=e.target.value as AccountFormValue['role'];setForm({...form,role,employeeCode:null,employeeId:null});setSelected('');}}>{(['rrhh','jefe','direccion','empleado'] as const).map(r=><option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></Field>
    {linked&&<div><p className="mb-2 text-sm font-medium">Empleado activo vinculado</p><TiEmployeePicker onPick={e=>{setForm({...form,employeeId:e.id,employeeCode:e.code});setSelected(`${e.code} · ${e.name}`);}}/>{selected&&<p className="mt-2 text-sm text-primary">{selected}</p>}</div>}
    <p className="text-xs text-muted-foreground">Solo identidades ficticias @alfarh.invalid. {user?'El cambio revoca las sesiones de esta cuenta.':'Se generará una contraseña temporal independiente, disponible para descargar una sola vez.'}</p>
    <Button type="submit" disabled={busy||(linked&&!form.employeeId)}>{busy?'Guardando…':user?'Guardar cambios':'Crear usuario'}</Button>
  </form>;
}
export function TiEmployeePicker({onPick}:{onPick:(e:{id:string;code:string;name:string})=>void}){
  const fetch=useServerFn(employeeChoices);const [q,setQ]=useState('');const [search,setSearch]=useState('');const [page,setPage]=useState(1);
  const result=useQuery({queryKey:['accounts','employee-choices',search,page],queryFn:()=>fetch({data:{search,page}})});
  return <div><div className="flex gap-2"><Input aria-label="Buscar empleado activo" placeholder="Nombre o código" value={q} onChange={e=>setQ(e.target.value)}/><Button type="button" variant="outline" aria-label="Buscar empleado" onClick={()=>{setSearch(q);setPage(1);}}><Search className="size-4"/></Button></div>
    {result.isPending?<p role="status" className="py-2 text-sm">Consultando empleados…</p>:result.isError?<div role="alert" className="py-2 text-sm text-destructive">No se pudieron consultar los empleados. <Button type="button" variant="ghost" onClick={()=>void result.refetch()}>Reintentar</Button></div>:<>
      <div className="mt-2 max-h-40 overflow-y-auto divide-y border">{result.data.items.length?result.data.items.map(e=><Button key={e.id} type="button" variant="ghost" className="h-auto w-full justify-start rounded-none px-3 py-2 text-left whitespace-normal" onClick={()=>onPick(e)}>{e.code} · {e.name}</Button>):<p className="p-3 text-sm text-muted-foreground">No se encontraron empleados activos.</p>}</div>
      <div className="mt-1 flex items-center justify-end gap-2"><Button type="button" size="icon" variant="ghost" aria-label="Empleados anteriores" disabled={page===1} onClick={()=>setPage(page-1)}><ChevronLeft/></Button><span className="text-xs">Página {page}</span><Button type="button" size="icon" variant="ghost" aria-label="Más empleados" disabled={result.data.items.length<20} onClick={()=>setPage(page+1)}><ChevronRight/></Button></div>
    </>}
  </div>;
}

export function downloadCredentials(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}