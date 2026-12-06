import { useRef,useState } from 'react';
import { BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer,PieChart,Pie,Cell } from 'recharts';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Section,selectCls } from './kit';
import { ReportVisualization } from '@/domain/report-visualization';
const metricLabels={sites:'Plantilla por sede',rates:'Indicadores porcentuales',contracts:'Plantilla por contrato',areas:'Plantilla por área',positions:'Plantilla por cargo',novelties:'Novedades aprobadas por tipo'} as const;
const colors=['#2563eb','#0d9488','#9333ea','#d97706','#64748b','#be185d'];
type Period={from:string;to:string;cutoff:string;site:string;area:string;contract:string};
export function ReportCharts({data,period}:{data:Record<string,unknown>;period:Period}){
  const [kind,setKind]=useState<'bars'|'pie'>('bars');const [metric,setMetric]=useState<keyof typeof metricLabels>('sites');
  const [error,setError]=useState('');const chart=useRef<HTMLDivElement>(null);
  const sites=ReportVisualization.sites(data['bySite']);const rates=ReportVisualization.rates(data).filter(r=>r.value!==null);
  const rows=metric==='sites'?sites.map(s=>({name:s.site,value:s.headcount})):metric==='rates'?rates.map(r=>({name:r.name,value:r.value as number})):ReportVisualization.groups(data[({contracts:'byContract',areas:'byArea',positions:'byPosition',novelties:'noveltyTypes'} as const)[metric]]);
  const pieAllowed=['sites','contracts','areas','positions','novelties'].includes(metric);
  async function exportChart(format:'png'|'pdf'){
    setError('');
    try{
      const svg=chart.current?.querySelector('svg.recharts-surface');if(!svg)throw new Error('No hay gráfica para exportar.');
      const rect=svg.getBoundingClientRect();if(!rect.width||!rect.height)throw new Error('La gráfica no está visible.');
      const clone=svg.cloneNode(true) as SVGSVGElement;clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',String(rect.width));clone.setAttribute('height',String(rect.height));clone.setAttribute('font-family','Arial, sans-serif');
      const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml;charset=utf-8'}));
      try{const image=new Image();await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('No se pudo convertir la gráfica.'));image.src=url;});
        const canvas=document.createElement('canvas');const w=Math.ceil(rect.width),h=Math.ceil(rect.height);canvas.width=Math.max(900,w*2);canvas.height=h*2+140+rows.length*26;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo preparar la exportación.');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#172c43';ctx.font='bold 24px Arial';ctx.fillText(metricLabels[metric],24,35);ctx.font='16px Arial';ctx.fillText('Periodo: '+period.from+' a '+period.to+' · Corte: '+period.cutoff,24,62);const labels=data['filterLabels'] as Record<string,string>|undefined;const filters=labels?Object.values(labels).join(' · '):'Filtros aplicados';ctx.fillText(filters.slice(0,140),24,85);
        ctx.drawImage(image,0,105,w*2,h*2);ctx.font='16px Arial';rows.forEach((r,i)=>ctx.fillText(r.name+': '+r.value.toLocaleString('es-CO')+(metric==='rates'?' %':''),24,h*2+130+i*26));
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('No se pudo generar el PNG.');
        let output:Blob=blob;if(format==='pdf'){const {PDFDocument}=await import('pdf-lib');const pdf=await PDFDocument.create();const png=await pdf.embedPng(await blob.arrayBuffer());const ratio=Math.min(1,792/png.width);const page=pdf.addPage([png.width*ratio,png.height*ratio]);page.drawImage(png,{x:0,y:0,width:png.width*ratio,height:png.height*ratio});const bytes=await pdf.save();output=new Blob([new Uint8Array(bytes)],{type:'application/pdf'});}
        const dl=URL.createObjectURL(output);const a=document.createElement('a');a.href=dl;a.download='alfarh-'+metric+'-'+period.cutoff+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(dl),1000);
      }finally{URL.revokeObjectURL(url);}
    }catch(e){setError(e instanceof Error?e.message:'No se pudo exportar la gráfica.');}
  }
  return <Section title="Visualización de indicadores"><p className="mb-3 text-sm text-muted-foreground">Personaliza la gráfica a partir de los resultados filtrados. Los porcentajes no calculables se excluyen de la gráfica.</p>
    <div className="mb-4 flex flex-wrap items-end gap-3"><label className="grid gap-1 text-sm">Indicador<select className={selectCls} value={metric} onChange={e=>{const value=e.target.value as typeof metric;setMetric(value);if(value==='rates')setKind('bars');}}>{Object.entries(metricLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="grid gap-1 text-sm">Tipo de gráfica<select className={selectCls} value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="bars">Barras</option>{pieAllowed&&<option value="pie">Distribución circular</option>}</select></label>
    <Button variant="outline" disabled={!rows.length} onClick={()=>void exportChart('png')}><Download/>PNG</Button><Button variant="outline" disabled={!rows.length} onClick={()=>void exportChart('pdf')}><Download/>PDF</Button></div>
    {rows.length?<><div ref={chart} className="h-80 min-w-0" role="img" aria-label={metricLabels[metric]}><ResponsiveContainer width="100%" height="100%">{kind==='pie'&&pieAllowed?<PieChart><Pie data={rows} dataKey="value" nameKey="name" outerRadius="80%">{rows.map((r,i)=><Cell key={r.name} fill={colors[i%colors.length]}/>)}</Pie><Tooltip/></PieChart>:<BarChart data={rows} margin={{top:12,right:16,left:0,bottom:12}}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" interval={0} tick={{fontSize:11}}/><YAxis {...(metric==='rates'?{unit:'%'}:{})}/><Tooltip/><Bar dataKey="value" name={metric==='rates'?'Porcentaje':metric==='novelties'?'Novedades':'Empleados'} fill="#2563eb" radius={[4,4,0,0]}/></BarChart>}</ResponsiveContainer></div>
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{rows.map((r,i)=><div key={r.name} className="rounded border p-3"><dt className="text-xs text-muted-foreground">{r.name}</dt><dd className="font-medium tabular-nums" style={{color:kind==='pie'?colors[i%colors.length]:undefined}}>{r.value.toLocaleString('es-CO')}{metric==='rates'?' %':''}</dd></div>)}</dl></>:<p className="text-sm text-muted-foreground">No existen resultados calculables para esta selección.</p>}
    {error&&<p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </Section>;
}
