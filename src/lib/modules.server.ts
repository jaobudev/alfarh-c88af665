import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { fillTemplate } from '@/domain/modules';
import { formatCop } from '@/domain/compensation';

export async function moduleService(client:SupabaseClient<Database>){
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  const {CloudModuleGateway}=await import('@/infrastructure/module-gateway.server');
  const {ModuleService}=await import('@/application/module-service');
  return new ModuleService(new CloudIdentityRepository(client),new CloudModuleGateway(client));
}
export async function privateStore(){ const {CloudPrivateStore}=await import('@/infrastructure/module-gateway.server'); return new CloudPrivateStore(); }

/** Renders an approved template to a real PDF. Synthetic records are watermarked as test data. */
export async function renderPdf(template:{title:string;body:string;signatory:string}, data:Record<string,unknown>){
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const brand=await supabaseAdmin.rpc('company_public_brand');
  const company=(brand.data as {legalName?:string}|null)?.legalName??'Alfa S.A.S.';
  data={...data,empresa:company,...(typeof data['salario']==='string'?{salario:formatCop(data['salario']).replace(' COP','')}:{} )};
  const pdf=await PDFDocument.create(); const page=pdf.addPage([612,792]);
  const font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean=(s:string)=>s.normalize('NFC').replace(/[^\x20-\x7E\xA0-\xFF\n]/g,'');
  page.drawText(clean(company),{x:56,y:730,size:12,font:bold,color:rgb(0.1,0.2,0.4)});
  page.drawText(clean(template.title),{x:56,y:690,size:16,font:bold});
  let y=650; for(const para of clean(fillTemplate(template.body,data)).split('\n')){ let line=''; for(const w of para.split(' ')){ const t=line?line+' '+w:w; if(font.widthOfTextAtSize(t,11)>500){ page.drawText(line,{x:56,y,size:11,font}); y-=16; line=w; } else line=t; } page.drawText(line,{x:56,y,size:11,font}); y-=24; }
  page.drawText('_______________________________',{x:56,y:y-40,size:11,font}); page.drawText(clean(template.signatory),{x:56,y:y-56,size:11,font});
  page.drawText('Firma manual requerida. Generado: '+new Date().toISOString().slice(0,10),{x:56,y:60,size:8,font,color:rgb(0.4,0.4,0.4)});
  if(data['sintetico']) page.drawText('DATOS SINTÉTICOS DE PRUEBA - SIN VALIDEZ'.replace('É','E'),{x:120,y:400,size:22,font:bold,color:rgb(0.85,0.2,0.2),opacity:0.35});
  return Buffer.from(await pdf.save()).toString('base64');
}

export async function buildExport(format:'csv'|'xlsx', header:Record<string,string>, rows:Array<Record<string,unknown>>){
  const meta=Object.entries(header).map(([k,v])=>[k,v]);
  if(format==='csv'){
    const esc=(v:unknown)=>{ const s=v===null||v===undefined?'':String(v); return /[",;\n]/.test(s)||/^[=+\-@]/.test(s)?'"'+s.replace(/^([=+\-@])/,"'$1").replace(/"/g,'""')+'"':s; };
    const cols=rows[0]?Object.keys(rows[0]):[];
    const lines=[...meta.map(r=>r.map(esc).join(',')),'',cols.join(','),...rows.map(r=>cols.map(c=>esc(r[c])).join(','))];
    return Buffer.from('\uFEFF'+lines.join('\n'),'utf8').toString('base64');
  }
  const XLSX=await import('xlsx');
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(meta),'Filtros');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'Datos');
  return Buffer.from(XLSX.write(wb,{type:'buffer',bookType:'xlsx'}) as Buffer).toString('base64');
}
