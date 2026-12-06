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
export async function renderPdf(template:{title:string;body:string;signatory:string}, data:Record<string,unknown>,kind?:string){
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
  // Compact graphic credential; no photo, QR verification or automatic signature is invented.
  if(kind==='digital_card'){
    const page=pdf.addPage([340,215]);const ink=rgb(.08,.18,.31);const muted=rgb(.28,.38,.49);
    page.drawRectangle({x:0,y:0,width:340,height:215,color:rgb(1,1,1)});
    page.drawRectangle({x:0,y:170,width:340,height:45,color:ink});
    let hy=196;for(const line of lines(company,logo?235:304,12,bold).slice(0,2)){page.drawText(line,{x:18,y:hy,size:12,font:bold,color:rgb(1,1,1)});hy-=14;}
    if(logo){const ratio=Math.min(60/logo.width,29/logo.height);page.drawImage(logo,{x:264,y:178,width:logo.width*ratio,height:logo.height*ratio});}
    page.drawRectangle({x:18,y:148,width:304,height:2,color:rgb(.1,.48,.57)});
    page.drawText('CREDENCIAL DE VINCULACION',{x:18,y:157,size:8,font:bold,color:muted});
    let y=130;for(const line of lines(String(data.nombre??''),304,15,bold).slice(0,2)){page.drawText(line,{x:18,y,size:15,font:bold,color:ink});y-=17;}
    for(const value of [String(data.cargo??''),String(data.tipo_documento??'')+' '+String(data.documento??'')]){
      for(const line of lines(value,304,10).slice(0,2)){page.drawText(line,{x:18,y,size:10,font,color:muted});y-=12;}
    }
    page.drawText('Expedida: '+String(data.fecha_expedicion),{x:18,y:39,size:8,font,color:muted});
    page.drawRectangle({x:0,y:0,width:340,height:25,color:ink});
    page.drawText(data.sintetico?'DEMOSTRACION - SIN VALIDEZ':'Identificacion interna · No es documento oficial',{x:18,y:9,size:8,font:bold,color:rgb(1,1,1)});
    // Preserve configured content on a second page, not cramped onto the card.
    const body=fillTemplate(template.body,data);
    if(body.trim()){let page2=pdf.addPage([612,792]);let yy=720;page2.drawText('Informacion complementaria de la credencial',{x:56,y:yy,size:14,font:bold,color:ink});yy-=32;
     for(const line of lines(body,500,11)){if(yy<70){page2=pdf.addPage([612,792]);yy=730;}page2.drawText(line,{x:56,y:yy,size:11,font});yy-=16;}
     if(data.sintetico)for(const pg of pdf.getPages().slice(1))pg.drawText('DEMOSTRACION - SIN VALIDEZ',{x:56,y:36,size:10,font:bold,color:rgb(.7,.2,.2)});
    }
    return Buffer.from(await pdf.save()).toString('base64');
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
    const esc=(v:unknown)=>{ let s=v===null||v===undefined?'':String(v); if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'; };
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