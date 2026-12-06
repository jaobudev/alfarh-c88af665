import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Download } from 'lucide-react';
import { exportReport } from '@/lib/modules.functions';
import { displayIndicator, type Indicator } from '@/domain/modules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReportCharts } from './ReportCharts';
import { PageTitle, QueryFeedback, Section, DecisionBlockers, Field, Msg, selectCls, useIdentity, useOpQuery, download } from './kit';

const today=new Date().toISOString().slice(0,10); const yearStart=today.slice(0,4)+'-01-01';
export function ReportsPage(){
  const me=useIdentity(); const isHR=me.roles.includes('rrhh');
  const filters=useOpQuery(['repf'],{op:'rep.filters'}); const [f,setF]=useState({from:yearStart,to:today,cutoff:today,site:'',area:'',contract:'',project:'',city:'',position:''}); const [applied,setApplied]=useState(f);
  const q=useOpQuery(['rep',applied],{op:'rep.indicators',from:applied.from,to:applied.to,cutoff:applied.cutoff,site:applied.site||null,area:applied.area||null,contract:applied.contract||null,project:applied.project||null,city:applied.city||null,position:applied.position||null});
  const exp=useServerFn(exportReport); const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
  const fo=(filters.data?.ok?filters.data:{sites:[],areas:[],contracts:[]}) as unknown as {sites:Array<{id:string;name:string}>;areas:Array<{id:string;name:string}>;contracts:Array<{id:string;name:string}>;projects?:Array<{id:string;name:string}>;positions?:Array<{id:string;name:string}>;cities?:string[]};
  const d=q.data?.ok?q.data:null;
  async function doExport(format:'csv'|'xlsx',detail:boolean){ setMsg(null); try{ const r=await exp({data:{format,detail,from:applied.from,to:applied.to,cutoff:applied.cutoff,site:applied.site||null,area:applied.area||null,contract:applied.contract||null,project:applied.project||null,city:applied.city||null,position:applied.position||null}}); if(r.ok) download(r.name,r.base64,format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); setMsg({ok:r.ok,text:r.ok?'Exportación generada con filtros y fecha de corte.':r.error}); }catch{ setMsg({ok:false,text:'No se pudo exportar.'}); } }
  const cards:Array<[string,Indicator|null,string]>=d?[['Plantilla activa a corte',{value:typeof d['headcount']==='number'?d['headcount']:null},'Personas activas en la fecha de corte'],['Rotación',d['turnover'] as Indicator,'Retiros / promedio plantilla inicio-fin × 100'],['Ausentismo',d['absenteeism'] as Indicator,'Horas elegibles / horas programadas × 100'],['Integridad documental',d['documentIntegrity'] as Indicator,'Expedientes completos vigentes / evaluados × 100'],['Desempeño promedio',d['performance'] as Indicator,'Resultados publicados en el periodo']]:[];
  return <>
    <PageTitle code="M6 · HU-M6-01/02 · AC-11/12" title="Indicadores y reportes">Consulta los indicadores de talento humano y exporta los resultados según el periodo y la fecha de corte seleccionados.</PageTitle>
    <DecisionBlockers keys={['m6.scheduled_hours','m6.absence_eligibility','m2.required_documents']}/>
    <Section title="Filtros"><form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" onSubmit={e=>{e.preventDefault();if(!f.from||!f.to||!f.cutoff||f.from>f.to||f.cutoff<f.from){setMsg({ok:false,text:"Revisa las fechas: el inicio no puede ser posterior al fin ni al corte."});return;}setMsg(null);setApplied({...f});}}>
      <Field id="rfrom" label="Periodo desde"><Input id="rfrom" required type="date" value={f.from} onChange={e=>setF({...f,from:e.target.value})}/></Field>
      <Field id="rto" label="Periodo hasta"><Input id="rto" required min={f.from} type="date" value={f.to} onChange={e=>setF({...f,to:e.target.value})}/></Field>
      <Field id="rcut" label="Fecha de corte"><Input id="rcut" required min={f.from} type="date" value={f.cutoff} onChange={e=>setF({...f,cutoff:e.target.value})}/></Field>
      <Field id="rsite" label="Sede"><select id="rsite" className={selectCls} value={f.site} onChange={e=>setF({...f,site:e.target.value})}><option value="">Todas</option>{(fo.sites??[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field id="rarea" label="Área"><select id="rarea" className={selectCls} value={f.area} onChange={e=>setF({...f,area:e.target.value})}><option value="">Todas</option>{(fo.areas??[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field id="rcon" label="Contrato"><select id="rcon" className={selectCls} value={f.contract} onChange={e=>setF({...f,contract:e.target.value})}><option value="">Todos</option>{(fo.contracts??[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field id="rproject" label="Proyecto"><select id="rproject" className={selectCls} value={f.project} onChange={e=>setF({...f,project:e.target.value})}><option value="">Todos</option>{(fo.projects??[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field id="rcity" label="Ciudad"><select id="rcity" className={selectCls} value={f.city} onChange={e=>setF({...f,city:e.target.value})}><option value="">Todas</option>{(fo.cities??[]).map(s=><option key={s}>{s}</option>)}</select></Field>
      <Field id="rposition" label="Cargo"><select id="rposition" className={selectCls} value={f.position} onChange={e=>setF({...f,position:e.target.value})}><option value="">Todos</option>{(fo.positions??[]).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <div className="sm:col-span-3 lg:col-span-6"><Button>Aplicar</Button><Button type="button" variant="outline" className="ml-2" onClick={()=>void q.refetch()}>Actualizar resultados</Button></div></form></Section>
    <Msg m={msg}/><QueryFeedback query={q}/><QueryFeedback query={filters}/>
    
    {d&&<Section title={`Resultados a corte ${applied.cutoff}`} aside={<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>doExport('csv',false)}><Download/>CSV</Button><Button variant="outline" onClick={()=>doExport('xlsx',false)}><Download/>XLSX</Button>{isHR&&<Button variant="outline" onClick={()=>doExport('xlsx',true)}><Download/>Detalle RRHH</Button>}</div>}>
      <dl className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-5">{cards.map(([k,v,hint])=><div key={k} className="bg-card p-4"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 font-display text-2xl">{k.startsWith('Plantilla')?v?.value:k.startsWith('Desempeño')?(v?.value??'No calculable'):displayIndicator(v??{value:null})}</dd>{v?.reason&&<p className="mt-1 text-xs text-warning-foreground">{v.reason}</p>}<p className="mt-2 text-xs text-muted-foreground">{hint}</p></div>)}</dl>
      <div className="mt-4 rounded-md border p-4"><p className="text-sm text-muted-foreground">Vacaciones pendientes de aprobación</p><p className="font-display text-2xl">{typeof d['pendingVacations']==='number'?d['pendingVacations']:'No calculable'}</p><p className="text-xs text-muted-foreground">Estado actual de solicitudes que intersectan el periodo, para la población a corte.</p></div><h3 className="mt-6 font-medium">Plantilla por sede</h3><ul className="mt-2 grid gap-1 text-sm sm:grid-cols-4">{(Array.isArray(d['bySite'])?d['bySite'] as Array<{site:string;headcount:number}>:[]).map(s=><li key={s.site} className="border p-2">{s.site}: <span className="font-medium">{s.headcount}</span></li>)}</ul>
      <dl className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Horas programadas reales</dt><dd>{String(d['scheduledHours']??'No calculable')}</dd></div><div><dt className="text-xs text-muted-foreground">Licencias programadas · horas separadas</dt><dd>{String(d['scheduledLicensesHours']??'No calculable')}</dd></div></dl>
    </Section>}
    {d&&<ReportCharts data={d} period={applied}/> }
  </>;
}