import { z } from 'zod';

const columns=['email','role','employeeCode','displayName'] as const;
const entrySchema=z.object({
  email:z.string().trim().email().max(320).transform(x=>x.toLowerCase()).refine(x=>x.endsWith('@alfarh.invalid'),'Usa un identificador autorizado para esta versión.'),
  role:z.enum(['rrhh','jefe','empleado','direccion']),
  employeeCode:z.string().trim().max(20).nullable(),
  displayName:z.string().trim().min(1).max(160),
}).strict().superRefine((e,c)=>{
  const linked=e.role==='jefe'||e.role==='empleado';
  if(linked!==Boolean(e.employeeCode))c.addIssue({code:'custom',message:linked?'La ficha del empleado es obligatoria.':'Este rol no admite ficha laboral.'});
});
export type ImportAccountEntry=z.infer<typeof entrySchema>;
export type AccountImportRow={row:number;identifier:string;entry?:ImportAccountEntry;error?:string};
export type AccountImportOutcome={row:number;identifier:string;status:'creado'|'actualizado'|'omitido'|'error'|'no_procesado';detail:string};
const MAX_ROWS=193;
const MAX_FILE_BYTES=1024*1024;

/** CSV reader that preserves quoted commas, escaped quotes and multiline fields. */
export class AccountImportParser {
  static csvTemplate(){return '\uFEFF'+columns.join(',')+'\r\n';}
  static jsonTemplate(){return JSON.stringify([{email:'empleado.nuevo@alfarh.invalid',role:'empleado',employeeCode:'ALFA-CODIGO',displayName:'Nombre completo'}],null,2);}
  private csv(text:string):string[][]{
    const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
    const pushField=()=>{row.push(field);field='';closed=false;};
    const pushRow=()=>{pushField();if(row.some(x=>x.trim()!==''))rows.push(row);row=[];if(rows.length>MAX_ROWS+1)throw new Error('Máximo 193 filas por archivo.');};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
      if(c===','){pushField();continue;}
      if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();continue;}
      if(closed)throw new Error('CSV inválido: caracteres después de una comilla de cierre.');
      if(c==='"'){if(field.length)throw new Error('CSV inválido: comillas dentro de un campo sin delimitar.');quoted=true;}else field+=c;
    }
    if(quoted)throw new Error('CSV inválido: comillas sin cerrar.');
    if(field.length||row.length||closed)pushRow();
    return rows;
  }
  parse(content:string,format:'csv'|'json'):AccountImportRow[]{
    if(new TextEncoder().encode(content).length>MAX_FILE_BYTES)throw new Error('El archivo supera 1 MiB.');
    const text=content.replace(/^\uFEFF/,'');let items:unknown[];
    if(format==='csv'){
      const rows=this.csv(text);const head=rows.shift()?.map(x=>x.trim());
      if(!head||head.length!==columns.length||new Set(head).size!==columns.length||columns.some(c=>!head.includes(c)))throw new Error('Encabezado CSV incorrecto. Descarga la plantilla.');
      items=rows.map(row=>row.length===head.length?Object.fromEntries(head.map((k,i)=>[k,k==='employeeCode'?(row[i]?.trim()||null):row[i]])):null);
    }else{
      const json:unknown=JSON.parse(text);
      if(!Array.isArray(json))throw new Error('El JSON debe ser una lista de cuentas.');
      items=json;
    }
    if(!items.length||items.length>MAX_ROWS)throw new Error('El archivo debe contener entre 1 y 193 cuentas.');
    const result=items.map((value,index):AccountImportRow=>{
      const row=index+1+(format==='csv'?1:0);
      const raw=value&&typeof value==='object'&&'email' in value?String(value.email??'').slice(0,320):'';
      const parsed=entrySchema.safeParse(value);
      return parsed.success?{row,identifier:parsed.data.email,entry:parsed.data}:{row,identifier:raw,error:parsed.error.issues.map(i=>i.message).join('; ')};
    });
    const emails=new Map<string,number>(),pairs=new Map<string,number>();
    for(const r of result){if(!r.entry)continue;const e=r.entry;emails.set(e.email,(emails.get(e.email)??0)+1);const pair=e.role+':'+(e.employeeCode??'-');pairs.set(pair,(pairs.get(pair)??0)+1);}
    return result.map(r=>{const e=r.entry;if(!e)return r;return (emails.get(e.email)??0)>1||(pairs.get(e.role+':'+(e.employeeCode??'-'))??0)>1?{row:r.row,identifier:r.identifier,error:'Cuenta o combinación rol/ficha duplicada dentro del archivo.'}:r;});
  }
  /** Prevent spreadsheet formula injection in the downloadable result. */
  static outcomeCsv(rows:readonly AccountImportOutcome[]):string{
    const cell=(v:unknown)=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    return '\uFEFF'+[['Fila','Identificador','Estado','Detalle'],...rows.map(r=>[r.row,r.identifier,r.status,r.detail])].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
  }
}
