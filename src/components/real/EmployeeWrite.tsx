import { useState,type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { saveEmployee,importEmployees } from '@/lib/alfarh.functions';
import { parseEmployeeCsv } from '@/domain/employee-import';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
const fields=[['code','Código'],['documentType','Tipo de documento'],['documentNumber','Número de documento'],['displayName','Nombre completo'],['siteCode','Código de sede'],['areaCode','Código de área'],['positionCode','Código de cargo'],['hireDate','Fecha de ingreso'],['terminationDate','Fecha de retiro (opcional)']] as const;
const errors:Record<string,string>={denied:'Tu cuenta no puede modificar fichas.',duplicate:'Ya existe un empleado con ese código o documento.',dates:'Las fechas no son coherentes.',siteCode:'Sede inexistente.',positionCode:'Cargo o área inexistente.',documentType:'Tipo de documento no válido.',documentNumber:'Número de documento no válido.',code:'Código no válido.',displayName:'Nombre no válido.'};
export function EmployeeCreateForm(){
  const save=useServerFn(saveEmployee);const client=useQueryClient();
  const [values,setValues]=useState<Record<string,string>>({});const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setMsg('');try{
    const r=await save({data:{id:null,employee:{code:values['code']??'',documentType:values['documentType']??'',documentNumber:values['documentNumber']??'',displayName:values['displayName']??'',siteCode:values['siteCode']??'',areaCode:values['areaCode']??'',positionCode:values['positionCode']??'',hireDate:values['hireDate']??'',terminationDate:values['terminationDate']||null}}});
    if(!r.ok){setMsg(errors[r.error??'']??'Revisa los datos.');return;}setValues({});setMsg('Ficha creada.');await client.invalidateQueries({queryKey:['alfarh','employees']});
  }catch{setMsg('No se pudo guardar la ficha.');}finally{setBusy(false);}}
  return <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">{fields.map(([k,l])=><div key={k}><label htmlFor={`f-${k}`} className="mb-1 block text-sm">{l}</label><Input id={`f-${k}`} type={k.endsWith('Date')?'date':'text'} value={values[k]??''} onChange={e=>setValues({...values,[k]:e.target.value})} required={k!=='terminationDate'}/></div>)}<div className="sm:col-span-3 flex items-center gap-4"><Button type="submit" disabled={busy}>Crear ficha</Button>{msg&&<p role="status" className="text-sm">{msg}</p>}</div></form>;
}
export function EmployeeImport(){
  const run=useServerFn(importEmployees);const client=useQueryClient();
  const [text,setText]=useState('');const [msg,setMsg]=useState('');const [rows,setRows]=useState<{row:number;ok:boolean;error:string|null}[]>([]);const [key]=useState(()=>crypto.randomUUID());
  async function submit(e:FormEvent){e.preventDefault();setMsg('');const parsed=parseEmployeeCsv(text);if(!parsed.ok){setMsg(parsed.error);return;}
    try{const r=await run({data:{idempotencyKey:key,rows:parsed.rows}});if(!r.ok){setMsg(errors[r.error??'']??'Lote no válido.');return;}
      setMsg(r.replayed?`Este lote ya fue procesado: ${r.accepted} aceptadas, ${r.rejected} rechazadas.`:`${r.accepted} filas aceptadas, ${r.rejected} rechazadas.`);setRows(r.rows??[]);await client.invalidateQueries({queryKey:['alfarh','employees']});}catch{setMsg('No se pudo procesar el lote.');}}
  return <form onSubmit={submit} className="space-y-3"><label htmlFor="csv" className="block text-sm">CSV (máx. 100 filas) con encabezado: {fields.map(f=>f[0]).join(',')}</label><textarea id="csv" className="h-40 w-full rounded-md border bg-background p-2 font-mono text-xs" value={text} onChange={e=>setText(e.target.value)}/><Button type="submit">Importar lote</Button>{msg&&<p role="status" className="text-sm">{msg}</p>}{rows.some(r=>!r.ok)&&<ul className="text-sm text-destructive">{rows.filter(r=>!r.ok).map(r=><li key={r.row}>Fila {r.row}: {errors[r.error??'']??r.error}</li>)}</ul>}</form>;
}
