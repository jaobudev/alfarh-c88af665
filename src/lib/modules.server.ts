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
  const configured=brand.data as {legalName?:string;logoPath?:string;logoMime?:string}|null;
  const company=configured?.legalName??String(data.empresa??'Alfa S.A.S.');
  data={...data,empresa:company,fecha_expedicion:new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota'}).format(new Date()),...(typeof data.salario==='string'?{salario:formatCop(data.salario).replace(' COP','')}: {})};
  const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean=(s:string)=>s.normalize('NFC').replace(/[^\x20-\x7E\xA0-\xFF\n]/g,'');
  let logo:Awaited<ReturnType<typeof pdf.embedPng>>|undefined;
  if(configured?.logoPath&&/^company-branding\/[0-9a-f-]+\.(png|jpg)$/.test(configured.logoPath)){
    const bytes=await (await privateStore()).get(configured.logoPath);
    if(bytes&&bytes.length<=2*1024*1024){try{logo=configured.logoMime==='image/png'?await pdf.embedPng(bytes):configured.logoMime==='image/jpeg'?await pdf.embedJpg(bytes):undefined;}catch{/* malformed logo must not block the document */}}
  }
  function lines(text:string,max:number,size:number,f=font){
    const result:string[]=[];
    for(const para of clean(text).split('\n')){
      let line='';
      for(const word of para.split(/\s+/)){
        const next=line?line+' '+word:word;
        if(f.widthOfTextAtSize(next,size)<=max){line=next;continue;}
        if(line){result.push(line);line='';}
        for(const c of word){if(f.widthOfTextAtSize(line+c,size)>max){result.push(line);line='';}line+=c;}
      }
      result.push(line);
    }return result;
  }
  function addPage(){
    const page=pdf.addPage([612,792]);
    if(logo){const ratio=Math.min(80/logo.width,42/logo.height);page.drawImage(logo,{x:476,y:724,width:logo.width*ratio,height:logo.height*ratio});}
    let header=744;for(const line of lines(company,400,12,bold).slice(0,2)){page.drawText(line,{x:56,y:header,size:12,font:bold,color:rgb(.1,.2,.4)});header-=15;}
    const identity=[data.nit?'NIT '+data.nit:'',data.ciudad??''].filter(Boolean).join(' · ');
    for(const line of lines(identity,400,9).slice(0,2)){page.drawText(line,{x:56,y:header,size:9,font});header-=12;}
    if(data.sintetico)page.drawText('DATOS DE DEMOSTRACION - SIN VALIDEZ',{x:98,y:400,size:20,font:bold,color:rgb(.85,.2,.2),opacity:.23});
    page.drawText('Documento generado por AlfaRH · Requiere revisión y firma cuando corresponda.',{x:56,y:45,size:8,font,color:rgb(.4,.4,.4)});
    return page;
  }
  let page=addPage(),y=675;
  for(const line of lines(template.title,500,16,bold)){page.drawText(line,{x:56,y,size:16,font:bold});y-=21;}
  y-=18;
  for(const line of lines(fillTemplate(template.body,data),500,11)){if(y<100){page=addPage();y=675;}page.drawText(line,{x:56,y,size:11,font});y-=16;}
  if(y<155){page=addPage();y=675;}
  y-=36;page.drawText('_______________________________',{x:56,y,size:11,font});
  for(const line of lines(template.signatory,500,11)){y-=16;page.drawText(line,{x:56,y,size:11,font});}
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