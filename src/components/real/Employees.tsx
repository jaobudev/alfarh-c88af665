import { useState } from 'react';
import { useQuery,useSuspenseQuery,queryOptions } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronLeft,ChevronRight,Search,History } from 'lucide-react';
import { searchEmployees,employeeDetail,employeeAggregates,employeeCatalogs } from '@/lib/employees.functions';
import { EmployeePolicy,FIELD_LABELS } from '@/domain/employee';
import type { SearchInput,Catalogs } from '@/domain/employee';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AccessDenied } from './Workspace';
import { workspaceQuery } from '@/lib/workspace-query';
import { EmployeeForm,EmployeeImport,RetireEmployee } from './EmployeeWrite';
import { Compensation } from './Compensation';
import { WorkScheduleForm } from '@/components/modules/AcademicConfiguration';

export const EMPTY_SEARCH:SearchInput={search:'',site:'',area:'',status:'',contract:'',page:1,pageSize:25};
export const employeesQuery=(f:SearchInput)=>queryOptions({queryKey:['alfarh','employees',f],queryFn:()=>searchEmployees({data:f})});
export const catalogsQuery=queryOptions({queryKey:['alfarh','m1-catalogs'],queryFn:()=>employeeCatalogs(),staleTime:300_000});
const aggregatesQuery=queryOptions({queryKey:['alfarh','employees','aggregates'],queryFn:()=>employeeAggregates()});
export const detailQuery=(id:string)=>queryOptions({queryKey:['alfarh','employees','detail',id],queryFn:()=>employeeDetail({data:{id}})});

const selectCls='h-9 w-full rounded-md border border-input bg-background px-2 text-sm';
function Select({id,label,value,onChange,options,all='Todas'}:{id:string;label:string;value:string;onChange:(v:string)=>void;options:{code:string;label:string}[];all?:string}){
  return <div className="min-w-0"><label htmlFor={id} className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
    <select id={id} className={selectCls} value={value} onChange={e=>onChange(e.target.value)}><option value="">{all}</option>{options.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}</select></div>;
}
export function StatusBadge({status}:{status:string}){return <span className={'inline-block rounded-full px-2 py-0.5 text-xs font-medium '+(status==='activo'?'bg-success/15 text-success':'bg-muted text-muted-foreground')}>{status==='activo'?'Activo':'Retirado'}</span>;}
export function SyntheticBadge(){return null;}

function Aggregates(){
  const q=useQuery(aggregatesQuery);
  if(q.isPending)return <p role="status">Cargando totales…</p>;
  if(q.isError||q.data.denied)return <AccessDenied message="Los totales agregados requieren una cuenta de Dirección o RRHH habilitada."/>;
  return <section aria-labelledby="agg-h"><h2 id="agg-h" className="mb-3 font-display text-xl">Plantilla agregada</h2><p className="mb-3 text-sm text-muted-foreground">Solo totales; no incluye datos individuales.</p>
    <div className="overflow-x-auto border-y"><table className="w-full text-left text-sm"><thead><tr className="bg-muted"><th className="p-3">Sede</th><th className="p-3">Estado</th><th className="p-3">Contrato</th><th className="p-3 text-right">Total</th></tr></thead>
    <tbody>{q.data.rows?.map((r,i)=><tr key={i} className="border-t"><td className="p-3">{r.site}</td><td className="p-3"><StatusBadge status={r.status}/></td><td className="p-3">{r.contract}</td><td className="p-3 text-right tabular-nums">{r.total}</td></tr>)}</tbody></table></div></section>;
}

export function RealEmployees(){
  const ws=useSuspenseQuery(workspaceQuery); const policy=new EmployeePolicy(ws.data.identity);
  const [f,setF]=useState<SearchInput>(EMPTY_SEARCH); const [draft,setDraft]=useState('');
  const [panel,setPanel]=useState<'none'|'create'|'import'>('none');
  const cats=useQuery(catalogsQuery); const query=useQuery({...employeesQuery(f),enabled:!policy.canSeeAggregates()||policy.canSearch()});
  const set=(patch:Partial<SearchInput>)=>setF({...f,...patch,page:patch.page??1});
  if(!policy.canSearch()&&policy.canSeeAggregates())return <><h1 className="mb-6 font-display text-3xl font-semibold text-institutional">Empleados</h1><Aggregates/></>;
  if(query.isPending)return <p role="status">Cargando fichas…</p>;
  if(query.isError)return <div role="alert" className="text-destructive">No se pudieron cargar las fichas. <Button variant="outline" onClick={()=>query.refetch()}>Reintentar</Button></div>;
  if(query.data.denied)return <AccessDenied message="La consulta requiere una cuenta habilitada de RRHH, una jefatura con asignaciones o el empleado titular. Mientras la evidencia de activación de seguridad esté pendiente, el acceso laboral permanece cerrado."/>;
  const c:Catalogs=cats.data??{denied:true};
  const pages=Math.max(1,Math.ceil(query.data.total/f.pageSize));
  return <>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex sm:justify-between">
      <div className="min-w-0"><h1 className="font-display text-3xl font-semibold text-institutional">Empleados</h1><p className="text-sm text-muted-foreground">{query.data.total} fichas en tu alcance</p></div>
      {policy.canWrite()&&<div className="flex shrink-0 gap-2"><Button variant={panel==='create'?'default':'outline'} onClick={()=>setPanel(panel==='create'?'none':'create')}>Nueva ficha</Button><Button variant={panel==='import'?'default':'outline'} onClick={()=>setPanel(panel==='import'?'none':'import')}>Importar CSV</Button></div>}
    </div>
    {panel==='create'&&<section className="my-6 rounded-lg border p-4" aria-label="Nueva ficha"><h2 className="mb-3 font-display text-xl">Nueva ficha</h2><EmployeeForm catalogs={c} onDone={()=>setPanel('none')}/></section>}
    {panel==='import'&&<section className="my-6 rounded-lg border p-4" aria-label="Importar lote"><h2 className="mb-3 font-display text-xl">Importar lote</h2><EmployeeImport/></section>}
    <form role="search" onSubmit={e=>{e.preventDefault();set({search:draft});}} className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div className="min-w-0 sm:col-span-2"><label className="mb-1 block text-xs font-medium text-muted-foreground" htmlFor="employee-search">Nombre, código o documento</label>
        <div className="flex gap-2"><Input id="employee-search" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={160}/><Button type="submit" aria-label="Buscar" title="Buscar"><Search/></Button></div></div>
      <Select id="f-site" label="Sede" value={f.site} onChange={v=>set({site:v})} options={c.sites??[]}/>
      <Select id="f-area" label="Área" value={f.area} onChange={v=>set({area:v})} options={c.areas??[]}/>
      <Select id="f-status" label="Estado" value={f.status} onChange={v=>set({status:v as SearchInput['status']})} options={[{code:'activo',label:'Activo'},{code:'retirado',label:'Retirado'}]} all="Todos"/>
      <Select id="f-contract" label="Contrato" value={f.contract} onChange={v=>set({contract:v})} options={[...(c.contracts??[]),{code:'TEST',label:'Contrato sintético (prueba)'}]} all="Todos"/>
    </form>
    <div className="overflow-x-auto border-y"><table className="w-full text-left text-sm"><caption className="sr-only">Fichas de empleados</caption>
      <thead><tr className="bg-muted"><th scope="col" className="p-3">Código</th><th scope="col" className="p-3">Nombre</th><th scope="col" className="p-3">Identificación</th><th scope="col" className="p-3">Sede</th><th scope="col" className="p-3">Área</th><th scope="col" className="p-3">Contrato</th><th scope="col" className="p-3">Estado</th></tr></thead>
      <tbody>{query.data.rows.length===0?<tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Sin resultados para los filtros aplicados.</td></tr>:query.data.rows.map(e=><tr key={e.id} className="border-t">
        <td className="p-3 font-mono text-xs">{e.code}</td><td className="p-3"><Link className="text-primary underline-offset-2 hover:underline" to="/empleados/$id" params={{id:e.id}}>{e.display_name}</Link>{e.synthetic&&<SyntheticBadge/>}</td>
        <td className="p-3 font-mono text-xs">{e.document_type} {e.document_number}</td><td className="p-3">{e.site}</td><td className="p-3">{e.area}</td><td className="p-3">{e.contract}</td><td className="p-3"><StatusBadge status={e.status}/></td></tr>)}</tbody></table></div>
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"><span>Página {f.page} de {pages}</span>
        <label htmlFor="page-size" className="sr-only">Filas por página</label><select id="page-size" className="h-8 rounded-md border bg-background px-1" value={f.pageSize} onChange={e=>set({pageSize:Number(e.target.value) as SearchInput['pageSize']})}>{[10,25,50,100].map(n=><option key={n} value={n}>{n} por página</option>)}</select></div>
      <div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Página anterior" title="Página anterior" disabled={f.page===1} onClick={()=>set({page:f.page-1})}><ChevronLeft/></Button><Button size="icon" variant="outline" aria-label="Página siguiente" title="Página siguiente" disabled={f.page>=pages} onClick={()=>set({page:f.page+1})}><ChevronRight/></Button></div>
    </div>
  </>;
}

export function RealEmployeeDetail({id}:{id:string}){
  const {data,isPending,isError,refetch}=useQuery(detailQuery(id)); const cats=useQuery(catalogsQuery); const [editing,setEditing]=useState(false);
  if(isPending)return <p role="status">Cargando ficha…</p>;
  if(isError)return <div role="alert">No se pudo consultar la ficha. <Button variant="outline" onClick={()=>refetch()}>Reintentar</Button></div>;
  if(data.denied||!data.employee)return <AccessDenied/>;
  const e=data.employee;
  const facts:[string,string][]=[['Identificación',`${e.document_type} ${e.document_number}`],['Sede',e.site],['Área',e.area],['Cargo',e.position],['Tipo de contrato',e.contract],['Fecha de ingreso',e.hire_date],['Fecha de retiro',e.termination_date??'—'],['Jefe inmediato',e.manager?`${e.manager_code} · ${e.manager}`:e.qa_hierarchy_root?'Raíz de jerarquía de prueba (QA)':e.top_hierarchy?'Cargo de máxima jerarquía':'—']];
  return <>
    <Link to="/empleados" className="text-sm text-primary"><ChevronLeft className="inline size-4"/>Volver a empleados</Link>
    <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0"><p className="font-mono text-xs text-primary">{e.code}</p><h1 className="mt-1 truncate font-display text-3xl font-semibold">{e.display_name}{e.synthetic&&<SyntheticBadge/>}</h1><div className="mt-2"><StatusBadge status={e.status}/></div></div>
      {data.canWrite&&!editing&&<div className="flex shrink-0 flex-wrap justify-end gap-2"><Button variant="outline" onClick={()=>setEditing(true)}>Editar</Button>{e.status==='activo'&&<RetireEmployee id={e.id} hireDate={e.hire_date}/>}</div>}
    </div>
    {editing?<section className="my-6 rounded-lg border p-4" aria-label="Editar ficha"><h2 className="mb-3 font-display text-xl">Editar ficha</h2>
      {e.synthetic&&<p className="mb-3 text-sm text-muted-foreground">Registro sintético de prueba: conserva su identidad y contrato de prueba; para editarlo deben asignarse valores aprobados.</p>}
      <EmployeeForm catalogs={cats.data??{denied:true}} id={e.id} initial={e} onDone={()=>setEditing(false)}/></section>
    :<dl className="my-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{facts.map(([k,v])=><div key={k} className="min-w-0"><dt className="text-xs font-medium text-muted-foreground">{k}</dt><dd className="truncate">{v}</dd></div>)}</dl>}
    <Compensation employeeId={id}/>
    {data.canWrite&&<WorkScheduleForm employeeId={id}/>}
    <h2 className="flex items-center gap-2 border-t pt-6 font-display text-xl"><History className="size-5"/>Historial laboral</h2><p className="mt-2 text-xs text-muted-foreground">Las referencias de catálogos se muestran con su denominación actual; los valores históricos permanecen conservados.</p>
    {data.history?.length?<ol className="mt-4 border-l pl-5">{data.history.map(m=><li key={m.id} className="relative pb-5"><span aria-hidden className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-primary"/>
      <p className="font-mono text-xs text-muted-foreground"><time dateTime={m.recorded_at}>{new Date(m.recorded_at).toLocaleString('es-CO')}</time> · {m.actor}</p>
      <p className="text-sm"><strong>{FIELD_LABELS[m.field]??m.field}:</strong> {m.previous_value||'Sin valor'} → {m.next_value||'Sin valor'}</p></li>)}</ol>
    :<p className="mt-4 text-sm text-muted-foreground">Sin movimientos registrados.</p>}
  </>;
}