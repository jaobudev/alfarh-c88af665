import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { listAccounts } from '@/lib/accounts.functions';
import { useIdentity,useOpQuery,QueryFeedback } from '@/components/modules/kit';

export function DashboardFacts(){
  const me=useIdentity();const ti=me.roles.includes('ti');const hr=me.roles.includes('rrhh');const jefe=me.roles.includes('jefe');const direction=me.roles.includes('direccion');
  const usersFn=useServerFn(listAccounts);
  const accounts=useQuery({queryKey:['accounts','dashboard'],queryFn:()=>usersFn({data:{search:'',role:'',state:'',page:1,pageSize:10}}),enabled:ti});
  const counts=useOpQuery(['dashboard','counts'],{op:'workspace.counts'},!ti);
  const count=(key:string)=>counts.data?.ok?Number(counts.data[key]):null;
  const stats:Array<[string,string|number|null]> = ti?[['Usuarios',accounts.data?.stats.total??null],['Accesos habilitados',accounts.data?.stats.enabled??null],['MFA verificados',accounts.data?.stats.mfa??null]]:direction?[['Plantilla registrada',count('employees')],['Ciclos publicados',count('cycles')]]:[['Empleados en tu alcance',count('employees')],['Documentos',count('documents')],['Vacaciones',count('vacations')],['Novedades',count('novelties')],['Resultados de demostración',count('evaluations')],...((hr||jefe)?[['Solicitudes por revisar',count('pendingVacations')] as [string,number|null]]:[])];
  return <><div className="my-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{stats.map(([label,value])=><div key={label} className="border-l-2 border-primary pl-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-3xl text-institutional">{value??'—'}</p></div>)}</div>{ti&&<QueryFeedback query={accounts}/>}{!ti&&<QueryFeedback query={counts}/>}</>;
}