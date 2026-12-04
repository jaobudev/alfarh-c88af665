export const IMPORT_COLUMNS=['code','documentType','documentNumber','displayName','siteCode','areaCode','positionCode','hireDate','terminationDate'] as const;
export type ImportRow=Record<string,string|null>;
/** Simple CSV (comma, optional double quotes). Row validation happens server-side per row. */
export function parseEmployeeCsv(text:string):{ok:true;rows:ImportRow[]}|{ok:false;error:string}{
  const lines=text.replace(/\r/g,'').split('\n').filter(l=>l.trim()!=='');
  if(lines.length<2)return {ok:false,error:'El archivo no tiene filas.'};
  const split=(l:string)=>{const out:string[]=[];let cur='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue;}if(ch===','&&!q){out.push(cur.trim());cur='';continue;}cur+=ch;}out.push(cur.trim());return out;};
  const header=split(lines[0]??'');
  if(IMPORT_COLUMNS.some((c,i)=>header[i]!==c)||header.length!==IMPORT_COLUMNS.length)return {ok:false,error:'Encabezado inválido.'};
  const body=lines.slice(1);
  if(body.length>100)return {ok:false,error:'Máximo 100 filas por lote.'};
  return {ok:true,rows:body.map(l=>{const v=split(l);return Object.fromEntries(IMPORT_COLUMNS.map((c,i)=>[c,v[i]?v[i]!.slice(0,160):(c==='terminationDate'?null:'')]));})};
}
