import {useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {Switch} from '@/components/ui/switch';
import {Section,Msg,QueryFeedback,selectCls} from '@/components/modules/kit';
import {ask} from '@/components/modules/dialogs';
import {readPermissionMatrix,changePermission,readHomeLayout,saveHomeLayout} from '@/lib/company-access.functions';
import {companyRole,type HomeLayout,type PermissionEntry} from '@/domain/company-access';
import type {z} from 'zod';
type Role=z.infer<typeof companyRole>;
const roles:Record<Role,string>={ti:'Tecnología de Información',rrhh:'Recursos Humanos',jefe:'Jefatura',empleado:'Empleado',direccion:'Dirección'};
const scopes={all:'Todos los empleados autorizados',own:'Propio',assigned:'Asignados',aggregate:'Agregado',technical:'Técnico'};
export function PermissionControls(){
 const list=useServerFn(readPermissionMatrix);const save=useServerFn(changePermission);const cache=useQueryClient();
 const q=useQuery({queryKey:['company-permissions'],queryFn:()=>list(),retry:false});const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 async function update(p:PermissionEntry){
  const reason=await ask({title:p.enabled?'Restringir operación':'Restaurar permiso autorizado',description:'El cambio afecta a las cuentas de '+roles[p.role]+'. No amplía su alcance original.',confirmLabel:'Guardar permiso',fields:[{id:'reason',label:'Justificación',kind:'textarea',minLength:10}]});
  if(!reason)return;setBusy(true);setMsg(null);try{const r=await save({data:{role:p.role,permissionId:p.permissionId,expected:p.enabled,enabled:!p.enabled,reason:reason['reason']}});setMsg({ok:r.ok,text:r.ok?'Permiso actualizado.':r.error??'No se aplicó.'});await cache.invalidateQueries({queryKey:['company-permissions']});}catch{setMsg({ok:false,text:'No se pudo confirmar el cambio.'});}finally{setBusy(false);}
 }
 return <Section title="Permisos configurables"><p className="mb-3 text-sm text-muted-foreground">Restricciones efectivas sobre operaciones existentes. No se pueden ampliar permisos a otros roles ni eliminar la verificación de seguridad. La configuración de otros recursos permanece fija.</p><QueryFeedback query={q}/><Msg m={msg}/>
 {q.data&&<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Perfil','Operación','Alcance','Habilitada'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{q.data.map(p=><tr key={p.role+p.permissionId} className="border-t"><td className="p-2">{roles[p.role]}</td><td className="p-2">{p.label}</td><td className="p-2">{scopes[p.scope]}</td><td className="p-2"><Switch aria-label={roles[p.role]+': '+p.label} checked={p.enabled} disabled={busy} onCheckedChange={()=>void update(p)}/></td></tr>)}</tbody></table></div>}
 </Section>;
}
export function HomeControls(){
 const read=useServerFn(readHomeLayout);const [role,setRole]=useState<Role>('ti');const q=useQuery({queryKey:['home-layout',role],queryFn:()=>read({data:{role}}),retry:false});
 return <Section title="Personalizar inicio por perfil"><p className="mb-3 text-sm text-muted-foreground">Elige qué secciones se muestran en la página de inicio. No modifica los permisos de acceso a los módulos.</p><label className="grid gap-1 text-sm">Perfil<select className={selectCls} value={role} onChange={e=>setRole(companyRole.parse(e.target.value))}>{Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><QueryFeedback query={q}/>{q.data&&<HomeForm key={q.data.role+':'+q.data.revision} initial={q.data}/>}</Section>;
}
function HomeForm({initial}:{initial:HomeLayout}){
 const [form,setForm]=useState(initial);const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);const save=useServerFn(saveHomeLayout);const cache=useQueryClient();
 return <form className="mt-4 grid gap-3" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const r=await save({data:form});setMsg({ok:r.ok,text:r.ok?'Inicio actualizado.':r.error??'No se aplicó.'});if(r.ok)await cache.invalidateQueries({queryKey:['home-layout']});}catch{setMsg({ok:false,text:'No se pudo guardar.'});}finally{setBusy(false);}}}>
 {([['showFacts','Indicadores'],['showShortcuts','Accesos rápidos'],['showNotices','Notificaciones recientes']] as const).map(([k,label])=><label key={k} className="flex items-center justify-between gap-2 rounded border p-3 text-sm">{label}<Switch checked={form[k]} onCheckedChange={v=>setForm(old=>({...old,[k]:v}))}/></label>)}
 <label className="grid gap-1 text-sm">Columnas de accesos rápidos<select className={selectCls} value={form.columns} onChange={e=>setForm(old=>({...old,columns:e.target.value==='2'?2:3}))}><option value={2}>Dos</option><option value={3}>Tres</option></select></label>
 <Button disabled={busy}>Guardar personalización</Button><Msg m={msg}/></form>;
}
