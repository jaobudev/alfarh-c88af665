import { useQuery,useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Bell, Check, FileText, CalendarDays, ClipboardList, BarChart3, ShieldCheck, Users, Settings2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { workspaceQuery } from '@/lib/workspace-query';
import { markNotification } from '@/lib/alfarh.functions';
import { Button } from '@/components/ui/button';
import { DashboardFacts } from './DashboardFacts';
import { brandQuery } from '@/lib/company-query';
import { readHomeLayout } from '@/lib/company-access.functions';
import { HomePresentation } from '@/domain/company-access';
import { eventLabel } from '@/domain/engagement';

const EVENTS:Record<string,string>={'account.security_pending':'Cuenta creada: habilitación de seguridad pendiente','account.academic_pending':'Cuenta académica creada: completa MFA y cambio inicial','document.expiry_30':'Un documento vence en 30 días','document.expiry_15':'Un documento vence en 15 días','document.expiry_7':'Un documento vence en 7 días','vacation.submitted':'Nueva solicitud de vacaciones por revisar','vacation.aprobada':'Tus vacaciones fueron aprobadas','vacation.rechazada':'Tu solicitud de vacaciones fue rechazada','vacation.cancelada':'Una solicitud de vacaciones fue cancelada','vacation.disfrutada':'Vacaciones registradas como disfrutadas','novelty.aprobada':'Tu novedad fue aprobada','novelty.rechazada':'Tu novedad fue rechazada','novelty.cancelada':'Una novedad fue cancelada','evaluation.published':'Tu resultado de evaluación fue publicado'};
type Tile={to:string;title:string;text:string;icon:ReactNode};
const T:Record<string,Tile[]>={
  rrhh:[{to:'/empleados',title:'Empleados',text:'Fichas, historial e importación',icon:<Users/>},{to:'/documentos',title:'Documentos',text:'Expedientes, versiones y alertas',icon:<FileText/>},{to:'/vacaciones',title:'Vacaciones',text:'Saldos y aprobaciones',icon:<CalendarDays/>},{to:'/novedades',title:'Novedades',text:'Radicación y decisión',icon:<ClipboardList/>},{to:'/desempeno',title:'Desempeño',text:'Ciclos y publicación',icon:<BarChart3/>},{to:'/reportes',title:'Reportes',text:'Indicadores y exportación',icon:<BarChart3/>}],
  jefe:[{to:'/vacaciones',title:'Aprobaciones de vacaciones',text:'Solicitudes de tu equipo',icon:<CalendarDays/>},{to:'/novedades',title:'Novedades del equipo',text:'Revisar y decidir',icon:<ClipboardList/>},{to:'/desempeno',title:'Evaluaciones asignadas',text:'Registrar calificaciones',icon:<BarChart3/>},{to:'/empleados',title:'Mi equipo',text:'Fichas de colaboradores asignados',icon:<Users/>}],
  empleado:[{to:'/vacaciones',title:'Mis vacaciones',text:'Saldo y solicitudes',icon:<CalendarDays/>},{to:'/documentos',title:'Mis documentos',text:'Expediente y certificado',icon:<FileText/>},{to:'/novedades',title:'Mis novedades',text:'Radicar y consultar',icon:<ClipboardList/>},{to:'/desempeno',title:'Mi evaluación',text:'Resultado publicado',icon:<BarChart3/>}],
  direccion:[{to:'/reportes',title:'Indicadores',text:'Datos agregados por periodo y corte',icon:<BarChart3/>},{to:'/desempeno',title:'Desempeño agregado',text:'Promedios por ciclo',icon:<BarChart3/>},{to:'/soporte',title:'Ayuda y soporte',text:'Solicitudes y seguimiento',icon:<ShieldCheck/>}],
  ti:[{to:'/plataforma/usuarios',title:'Usuarios y roles',text:'Cuentas y asignaciones',icon:<Users/>},{to:'/plataforma/auditoria',title:'Registros / Logs',text:'Eventos y defectos',icon:<ShieldCheck/>},{to:'/plataforma/tareas',title:'Tareas y correo',text:'Programación y bandeja',icon:<Settings2/>},{to:'/plataforma/empresa',title:'Configurar empresa',text:'Organización, marca y acceso',icon:<Settings2/>}],
};
/** Home adapted to the authenticated roles; shows only links and counts the role is allowed to see. */
export function RoleDashboard(){
  const {data:brand}=useSuspenseQuery(brandQuery);
  const {data}=useSuspenseQuery(workspaceQuery); const mark=useServerFn(markNotification); const client=useQueryClient(); const [error,setError]=useState('');
  const readLayout=useServerFn(readHomeLayout);const layout=useQuery({queryKey:['home-layout','own',data.identity.roles.join(',')],queryFn:()=>readLayout({data:{role:null}}),retry:false});
  const view=new HomePresentation(layout.data??{showFacts:true,showShortcuts:true,showNotices:true,columns:3});
  const roles=data.identity.roles as string[]; const tiles=[...new Map(roles.flatMap(r=>T[r]??[]).map(t=>[t.to,t])).values()];
  const pending=data.decisions.filter(d=>d.status!=='approved').length; const unread=data.notifications.filter(n=>!n.read_at).length;
  return <>
    <p className="font-mono text-xs text-muted-foreground">{brand.tradeName||brand.legalName}</p>
    <h1 className="mt-2 font-display text-3xl font-semibold text-institutional">Hola, {data.identity.displayName}</h1>
    {view.facts&&<DashboardFacts/>}
    {!data.identity.enabled&&<p className="mb-6 max-w-3xl border-l-4 border-warning bg-warning/10 p-4 text-sm">Los datos laborales se abrirán cuando se complete la habilitación de seguridad y el cambio inicial de contraseña.</p>}
    {view.shortcuts&&tiles.length>0&&<section className="mb-8"><h2 className="mb-3 font-display text-xl">Tu espacio de trabajo</h2><div className={"grid gap-3 "+view.grid}>{tiles.map(t=><Link key={t.to} to={t.to} className="group grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-md border bg-card p-4 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"><span className="text-primary [&>svg]:h-5 [&>svg]:w-5">{t.icon}</span><span className="min-w-0"><span className="block font-medium group-hover:text-primary">{t.title}</span><span className="block text-sm text-muted-foreground">{t.text}</span></span></Link>)}</div></section>}
    {view.notices&&<section><h2 className="mb-3 flex items-center gap-2 font-display text-xl"><Bell className="h-5 w-5"/>Notificaciones</h2>{error&&<p role="alert" className="text-destructive">{error}</p>}
      {data.notifications.length===0?<p className="text-sm text-muted-foreground">No tienes notificaciones.</p>:<ul>{data.notifications.map(n=><li key={n.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b py-3"><div className="min-w-0"><p className={'text-sm '+(n.read_at?'text-muted-foreground':'font-medium')}>{eventLabel(n.event_code)}</p><time className="font-mono text-xs text-muted-foreground">{n.created_at.slice(0,16).replace('T',' ')}</time></div>
        <Button variant="ghost" size="icon" disabled={Boolean(n.read_at)} aria-label={n.read_at?'Leída':'Marcar como leída'} title={n.read_at?'Leída':'Marcar como leída'} onClick={async()=>{try{const ok=await mark({data:{id:n.id}});if(!ok)throw new Error();await client.invalidateQueries({queryKey:workspaceQuery.queryKey});}catch{setError('No se pudo actualizar la notificación.');}}}><Check/></Button></li>)}</ul>}</section>}
    {view.notices&&data.academicNotifications.length>0&&<section className="mt-6"><h2 className="mb-3 font-display text-xl">Avisos de demostración</h2><ul className="divide-y border-y text-sm">{data.academicNotifications.map(n=><li key={n.id} className="py-3">{n.event==='academic.document'?'Documento de demostración':'Trámite de demostración'} · {n.createdAt.slice(0,10)}</li>)}</ul></section>}
  </>;
}
function Stat({label,value,tone=''}:{label:string;value:string;tone?:string}){ return <div className="border-l-2 border-primary pl-4"><p className="text-xs text-muted-foreground">{label}</p><p className={'font-display text-2xl '+tone}>{value}</p></div>; }
