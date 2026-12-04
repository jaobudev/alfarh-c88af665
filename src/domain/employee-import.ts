/** Flexible CSV import: header in any order, Spanish or technical names, comma or semicolon.
 * Every row is validated again server-side (m1_import_batch); this only shapes the payload. */
export const IMPORT_COLUMNS=['code','documentType','documentNumber','givenNames','familyNames','siteCode','areaCode','positionCode','contractType','hireDate','status','terminationDate','managerCode'] as const;
const ALIASES:Record<string,(typeof IMPORT_COLUMNS)[number]>={
  codigo:'code',código:'code',tipodocumento:'documentType',tipoidentificacion:'documentType',tipoidentificación:'documentType',numerodocumento:'documentNumber',númerodocumento:'documentNumber',
  documento:'documentNumber',nombres:'givenNames',apellidos:'familyNames',sede:'siteCode',area:'areaCode',área:'areaCode',cargo:'positionCode',contrato:'contractType',
  tipocontrato:'contractType',fechaingreso:'hireDate',estado:'status',estadolaboral:'status',fecharetiro:'terminationDate',jefe:'managerCode',jefeinmediato:'managerCode',codigojefe:'managerCode',códigojefe:'managerCode'};
export type ImportRow=Record<string,string|null>;
const norm=(h:string)=>h.trim().toLowerCase().replace(/[\s_-]/g,'');
export function parseEmployeeCsv(text:string):{ok:true;rows:ImportRow[]}|{ok:false;error:string}{
  const lines=text.replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n').filter(l=>l.trim()!=='');
  if(lines.length<2)return {ok:false,error:'El archivo no tiene filas.'};
  const sep=(lines[0]??'').split(';').length>(lines[0]??'').split(',').length?';':',';
  const split=(l:string)=>{const out:string[]=[];let cur='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue;}if(ch===sep&&!q){out.push(cur.trim());cur='';continue;}cur+=ch;}out.push(cur.trim());return out;};
  const header=split(lines[0]??'').map(h=>{const n=norm(h);return (IMPORT_COLUMNS as readonly string[]).find(c=>c.toLowerCase()===n)??ALIASES[n]??null;});
  const missing=IMPORT_COLUMNS.filter(c=>c!=='terminationDate'&&c!=='managerCode'&&!header.includes(c));
  if(missing.length)return {ok:false,error:'Encabezado incompleto. Faltan: '+missing.join(', ')};
  const body=lines.slice(1);
  if(body.length>100)return {ok:false,error:'Máximo 100 filas por lote.'};
  return {ok:true,rows:body.map(l=>{const v=split(l);const row:ImportRow={};IMPORT_COLUMNS.forEach(c=>{const i=header.indexOf(c);const val=i>=0?(v[i]??'').slice(0,160):'';row[c]=c==='terminationDate'?(val||null):val;});
    if(row['status'])row['status']=row['status'].toLowerCase();if(row['documentType'])row['documentType']=row['documentType'].toUpperCase();if(row['contractType'])row['contractType']=row['contractType'].toUpperCase();return row;})};
}
