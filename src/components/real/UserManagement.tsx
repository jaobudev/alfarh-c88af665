import { useEffect,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Plus,Search,Pencil,KeyRound,ShieldCheck,Power,RefreshCw,ChevronLeft,ChevronRight,Download,Users } from 'lucide-react';
import { listAccounts,manageAccount,resetOtherAccount,listAssignments } from '@/lib/accounts.functions';
import { provisionAccount } from '@/lib/security.functions';
import { ROLE_LABELS,type AccountRow } from '@/domain/accounts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { useIdentity,selectCls,Msg } from '@/components/modules/kit';
import { confirmAsk,ask } from '@/components/modules/dialogs';
import { AccessDenied } from './Workspace';
import { AccountForm,type AccountFormValue,downloadCredentials,TiEmployeePicker } from './AccountForm';
import { AccountProvisioning } from './AccountProvisioning';

export function UsersAdmin(){
  const me=useIdentity();const client=useQueryClient();const fetch=useServerFn(listAccounts);const change=useServerFn(manageAccount);const create=useServerFn(provisionAccount);const reset=useServerFn(resetOtherAccount);
  const [q,setQ]=useState('');const [filters,setFilters]=useState<{search:string;role:AccountRow['role']|'';state:''|'enabled'|'disabled';page:number;pageSize:10|25|50}>({search:'',role:'',state:'',page:1,pageSize:10});
  const [modal,setModal]=useState<'new'|AccountRow|null>(null);const [assignment,setAssignment]=useState<AccountRow|null>(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
  const [secret,setSecret]=useState<{email:string;temporaryPassword:string}|null>(null);
  useEffect(()=>{if(!secret&&!busy)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[secret,busy]);
  const users=useQuery({queryKey:['accounts','list',filters],queryFn:()=>fetch({data:{...filters,role:filters.role??''}}),enabled:me.roles.includes('ti'),retry:false});
  async function refresh(){await client.invalidateQueries({queryKey:['accounts']});await client.invalidateQueries({queryKey:['mod','users']});}
  async function submit(value:AccountFormValue){
    setBusy(true);setMessage(null);
    try{
      if(modal==='new'){
        const result=await create({data:{email:value.email,role:value.role,employeeCode:value.employeeCode,displayName:value.displayName}});
        if(!result.ok){setMessage({ok:false,text:result.error});return;}
        setSecret({email:value.email,temporaryPassword:result.temporaryPassword});setMessage({ok:true,text:'Cuenta creada. Descarga su contraseña temporal antes de salir.'});
      }else if(modal){const result=await change({data:{action:'edit',userId:modal.id,name:value.displayName,role:value.role,employeeId:value.employeeId}});if(!result.ok){setMessage({ok:false,text:result.error??'No se aplicó el cambio.'});return;}setMessage({ok:true,text:'Cuenta actualizada; sus sesiones anteriores quedaron revocadas.'});}
      setModal(null);await refresh();
    }catch(e){setMessage({ok:false,text:e instanceof Error?e.message:'No se pudo completar la operación.'});}finally{setBusy(false);}
  }
  async function action(user:AccountRow,kind:'enabled'|'sessions'|'reset'){
    const title=kind==='reset'?'¿Restablecer la contraseña?':kind==='sessions'?'¿Revocar las sesiones?':user.enabled?'¿Desactivar el acceso?':'¿Activar el acceso?';
    if(!await confirmAsk(title,`${user.name}. ${kind==='reset'?'Se conserva MFA y se exigirá cambio inicial.':'El cambio queda registrado en seguridad.'}`,'Confirmar',kind!=='enabled'||user.enabled))return;
    setBusy(true);setMessage(null);
    try{
      if(kind==='reset'){const r=await reset({data:{userId:user.id}});if(!r.ok){setMessage({ok:false,text:r.error});return;}setSecret({email:user.email,temporaryPassword:r.temporaryPassword});}
      else{const r=await change({data:kind==='enabled'?{action:'enabled',userId:user.id,enabled:!user.enabled}:{action:'sessions',userId:user.id}});if(!r.ok){setMessage({ok:false,text:r.error??'No se aplicó el cambio.'});return;}}
      setMessage({ok:true,text:kind==='reset'?'Contraseña restablecida. Descarga la temporal una sola vez.':'Cambio registrado.'});await refresh();
    }catch(e){setMessage({ok:false,text:e instanceof Error?e.message:'No se pudo completar el cambio.'});}finally{setBusy(false);}
  }
  if(!me.roles.includes('ti'))return <AccessDenied message="La administración de cuentas es exclusiva de TI."/>;
  const stats=users.data?.stats;
  return <>
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-display text-3xl font-semibold text-institutional">Usuarios</h1><p className="mt-1 text-sm text-muted-foreground">Cuentas, acceso y equipos de AlfaRH</p></div><Button disabled={busy||Boolean(secret)} onClick={()=>{setMessage(null);setModal('new');}}><Plus/>Nuevo usuario</Button></header>
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{([['Usuarios',stats?.total],['Acceso habilitado',stats?.enabled],['MFA verificado',stats?.mfa],['Cambio inicial pendiente',stats?.pending]] as const).map(([label,count])=><div key={label} className="border-l-2 border-primary pl-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-2xl">{count??'—'}</p></div>)}</div>
    <form className="mb-4 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setFilters({...filters,search:q,page:1});}}><div className="relative min-w-52 flex-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Buscar usuarios" placeholder="Nombre, correo o código" value={q} onChange={e=>setQ(e.target.value)}/></div><select aria-label="Filtrar rol" className={selectCls} value={filters.role??''} onChange={e=>setFilters({...filters,role:e.target.value as AccountRow['role']|'',page:1})}><option value="">Todos los roles</option>{Object.entries(ROLE_LABELS).map(([r,l])=><option key={r} value={r}>{l}</option>)}</select><select aria-label="Filtrar acceso" className={selectCls} value={filters.state} onChange={e=>setFilters({...filters,state:e.target.value as typeof filters.state,page:1})}><option value="">Todos los estados</option><option value="enabled">Habilitado</option><option value="disabled">Deshabilitado</option></select><Button type="submit" variant="outline">Buscar</Button><Button type="button" variant="ghost" size="icon" aria-label="Actualizar usuarios" onClick={()=>void users.refetch()}><RefreshCw/></Button></form>
    <Msg m={message}/>
    {secret&&<div role="status" className="my-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-warning bg-warning/10 p-4"><p className="text-sm">Credencial temporal disponible para {secret.email}. No se mostrará en pantalla.</p><Button onClick={()=>{downloadCredentials('alfarh-credencial-temporal.json',{...secret,requiresPasswordChange:true});setSecret(null);}}><Download/>Descargar una sola vez</Button></div>}
    {users.isPending?<p role="status" className="border-y py-10 text-sm">Consultando cuentas…</p>:users.isError?<div role="alert" className="border-y py-8"><p className="text-sm text-destructive">{users.error instanceof Error?users.error.message:'No se pudieron consultar las cuentas.'}</p><Button className="mt-3" variant="outline" onClick={()=>void users.refetch()}><RefreshCw/>Reintentar</Button></div>:users.data&&<>
      <div className="overflow-x-auto border-y"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{['Usuario','Rol','Acceso','Ficha vinculada','Seguridad','Acciones'].map(h=><th key={h} className="px-3 py-3 font-medium">{h}</th>)}</tr></thead><tbody>{users.data.items.length?users.data.items.map(u=><tr key={u.id} className="border-t align-top"><td className="px-3 py-4"><p className="font-medium">{u.name}{u.id===me.id&&<span className="ml-2 text-xs text-primary">Tu cuenta</span>}</p><p className="mt-1 text-xs text-muted-foreground">{u.email}</p></td><td className="px-3 py-4">{u.role?ROLE_LABELS[u.role]:'Sin rol'}</td><td className="px-3 py-4"><span className={u.enabled?'text-success':'text-muted-foreground'}>{u.enabled?'Habilitado':'Deshabilitado'}</span></td><td className="px-3 py-4"><p>{u.employeeCode??'—'}</p>{u.employeeName&&<p className="text-xs text-muted-foreground">{u.employeeName}</p>}</td><td className="px-3 py-4 text-xs"><p>{u.mfaVerified?'MFA verificado':u.role==='empleado'?'MFA opcional':'MFA pendiente'}</p><p className="mt-1 text-muted-foreground">{u.mustChange?'Cambio inicial pendiente':'Contraseña actualizada'}</p></td><td className="px-3 py-3"><div className="flex gap-1">{u.id===me.id||u.role==='ti'?<span className="py-1 text-xs text-muted-foreground">Cuenta protegida</span>:<>
        <Button size="icon" variant="ghost" title="Editar usuario" aria-label={`Editar ${u.name}`} disabled={busy||Boolean(secret)} onClick={()=>{setMessage(null);setModal(u);}}><Pencil className="size-4"/></Button><Button size="icon" variant="ghost" title={u.enabled?'Desactivar acceso':'Activar acceso'} aria-label={`${u.enabled?'Desactivar':'Activar'} ${u.name}`} disabled={busy} onClick={()=>void action(u,'enabled')}><Power className="size-4"/></Button><Button size="icon" variant="ghost" title="Revocar sesiones" aria-label={`Revocar sesiones de ${u.name}`} disabled={busy} onClick={()=>void action(u,'sessions')}><ShieldCheck className="size-4"/></Button><Button size="icon" variant="ghost" title="Restablecer contraseña" aria-label={`Restablecer contraseña de ${u.name}`} disabled={busy||Boolean(secret)} onClick={()=>void action(u,'reset')}><KeyRound className="size-4"/></Button>{u.role==='jefe'&&<Button size="icon" variant="ghost" title="Gestionar equipo" aria-label={`Equipo de ${u.name}`} onClick={()=>setAssignment(u)}><Users className="size-4"/></Button>}
      </>}</div></td></tr>):<tr><td colSpan={6} className="p-10 text-center text-muted-foreground">No hay usuarios que coincidan con estos filtros.</td></tr>}</tbody></table></div>
      <div className="my-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span>{users.data.total} usuarios · Página {filters.page} de {Math.max(1,Math.ceil(users.data.total/filters.pageSize))}</span><div className="flex items-center gap-2"><select aria-label="Usuarios por página" className={selectCls} value={filters.pageSize} onChange={e=>setFilters({...filters,pageSize:Number(e.target.value) as 10|25|50,page:1})}>{[10,25,50].map(n=><option key={n} value={n}>{n} por página</option>)}</select><Button size="icon" variant="outline" aria-label="Página anterior" disabled={filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}><ChevronLeft/></Button><Button size="icon" variant="outline" aria-label="Página siguiente" disabled={filters.page*filters.pageSize>=users.data.total} onClick={()=>setFilters({...filters,page:filters.page+1})}><ChevronRight/></Button></div></div>
    </>}
    <div className="mt-8"><AccountProvisioning/></div>
    <Dialog open={Boolean(modal)} onOpenChange={open=>{if(!open&&!busy)setModal(null);}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{modal==='new'?'Nuevo usuario':'Editar usuario'}</DialogTitle><DialogDescription>{modal==='new'?'Crear una identidad para datos ficticios.':'Modificar otra cuenta sin alterar tu acceso.'}</DialogDescription></DialogHeader>{modal&&<AccountForm key={modal==='new'?'new':modal.id} {...(modal==='new'?{}:{user:modal})} busy={busy} onSubmit={v=>void submit(v)}/>}<Msg m={message}/></DialogContent></Dialog>
    <Dialog open={Boolean(assignment)} onOpenChange={open=>{if(!open)setAssignment(null);}}><DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>Equipo de {assignment?.name}</DialogTitle><DialogDescription>Asignaciones de la jerarquía autorizada, sin contenido laboral.</DialogDescription></DialogHeader>{assignment&&<AssignmentEditor user={assignment}/>}</DialogContent></Dialog>
  </>;
}

function AssignmentEditor({user}:{user:AccountRow}){
  const fetch=useServerFn(listAssignments);const change=useServerFn(manageAccount);const client=useQueryClient();const [selected,setSelected]=useState<{id:string;code:string;name:string}|null>(null);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);const [busy,setBusy]=useState(false);
  const rows=useQuery({queryKey:['accounts','assignments',user.id],queryFn:()=>fetch({data:{userId:user.id}})});
  async function act(action:'assignment_sync'|'assign'|'assignment_end',employeeId?:string){
    const values=action==='assignment_sync'?null:await ask({title:action==='assign'?'Iniciar asignación':'Finalizar asignación',confirmLabel:'Guardar',fields:[{id:'date',label:action==='assign'?'Fecha de inicio':'Último día asignado',kind:'date'}]});
    if(action!=='assignment_sync'&&!values?.['date'])return;
    setBusy(true);try{const r=await change({data:action==='assignment_sync'?{action,userId:user.id}:{action,userId:user.id,employeeId:employeeId??'',date:values?.['date']??''}});setMsg({ok:r.ok,text:r.ok?'Asignación registrada.':r.error??'No se aplicó el cambio.'});if(r.ok)await client.invalidateQueries({queryKey:['accounts','assignments']});}catch(e){setMsg({ok:false,text:e instanceof Error?e.message:'No se pudo guardar.'});}finally{setBusy(false);}
  }
  return <><Button variant="outline" disabled={busy} onClick={()=>void act('assignment_sync')}>Conciliar equipo existente</Button>{rows.isPending?<p role="status">Consultando equipo…</p>:rows.isError?<p role="alert" className="text-destructive">No se pudo consultar el equipo. <Button variant="ghost" onClick={()=>void rows.refetch()}>Reintentar</Button></p>:<div className="max-h-64 overflow-y-auto divide-y border-y">{rows.data.items.map((e,i)=><div key={`${e.employeeId}-${i}`} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p>{e.code} · {e.name}</p><p className="text-xs text-muted-foreground">{e.startsOn?`${e.startsOn} → ${e.endsOn??'Vigente'}`:'Vínculo por jerarquía'}</p></div>{e.startsOn&&!e.endsOn&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>void act('assignment_end',e.employeeId)}>Finalizar</Button>}</div>)}</div>}<TiEmployeePicker onPick={setSelected}/>{selected&&<Button variant="outline" disabled={busy} onClick={()=>void act('assign',selected.id)}>Asignar {selected.code}</Button>}<Msg m={msg}/></>;
}