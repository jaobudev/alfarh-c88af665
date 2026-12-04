import { useState,type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { saveEmployee,importEmployees,retireEmployee } from '@/lib/employees.functions';
import { parseEmployeeCsv,IMPORT_COLUMNS,type ImportRow } from '@/domain/employee-import';
import { EmployeeDraft,employeeInputSchema,ERROR_MESSAGES,CONTRACT_TYPES } from '@/domain/employee';
import type { Catalogs,EmployeeCard,ImportResult } from '@/domain/employee';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const selectCls='h-9 w-full rounded-md border border-input bg-background px-2 text-sm';
type Initial=NonNullable<EmployeeCard['employee']>;
const msg=(code?:string)=>ERROR_MESSAGES[code??'']??'Revisa los datos.';

export function EmployeeForm({catalogs,id=null,initial,onDone}:{catalogs:Catalogs;id?:string|null;initial?:Initial;onDone:()=>void}){
  const save=useServerFn(saveEmployee); const client=useQueryClient();
  const [v,setV]=useState<Record<string,string>>(()=>({code:initial?.code??'',documentType:initial?.document_type??'',
    documentNumber:initial&&!initial.document_number.includes('•')?initial.document_number:'',givenNames:initial?.given_names??'',familyNames:initial?.family_names??'',siteCode:initial?.site_code??'',areaCode:initial?.area_code??'',
    positionCode:initial?.position_code??'',contractType:CONTRACT_TYPES.includes(initial?.contract_code as never)?initial!.contract_code:'',hireDate:initial?.hire_date??'',status:initial?.status??'activo',terminationDate:initial?.termination_date??'',managerCode:initial?.manager_code??''}));
  const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const set=(k:string)=>(e:{target:{value:string}})=>setV(p=>({...p,[k]:e.target.value,...(k==='areaCode'?{positionCode:''}:{}),...(k==='status'&&e.target.value==='activo'?{terminationDate:''}:{})}));
  async function submit(e:FormEvent){e.preventDefault();setError('');
    const parsed=employeeInputSchema.safeParse({...v,terminationDate:v['terminationDate']||null});
    if(parsed.success){const d=new EmployeeDraft(parsed.data);if(!d.isValid()){setError(msg(d.errors()[0]));return;}}
    if(!parsed.success){setError('Completa todos los campos obligatorios con valores válidos ('+parsed.error.issues.map(i=>i.path.join('.')).join(', ')+').');return;}
    setBusy(true);try{const r=await save({data:{id,employee:parsed.data}});if(!r.ok){setError(msg(r.error));return;}
      await client.invalidateQueries({queryKey:['alfarh','employees']});onDone();}catch{setError('No se pudo guardar la ficha.');}finally{setBusy(false);}}
  const field=(k:string,label:string,el:React.ReactNode)=><div key={k} className="min-w-0"><label htmlFor={`f-${k}`} className="mb-1 block text-sm">{label}</label>{el}</div>;
  const sel=(k:string,label:string,opts:{code:string;label:string}[],required=true)=>field(k,label,<select id={`f-${k}`} className={selectCls} value={v[k]} onChange={set(k)} required={required}><option value="">Selecciona…</option>{opts.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}</select>);
  const inp=(k:string,label:string,type='text',required=true,extra:Record<string,unknown>={})=>field(k,label,<Input id={`f-${k}`} type={type} value={v[k]} onChange={set(k)} required={required} {...extra}/>);
  return <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" noValidate>
    <p className="border-l-4 border-warning bg-warning/10 p-3 text-sm sm:col-span-2 lg:col-span-3">Entorno académico: registra únicamente datos ficticios. El código debe comenzar por ALFA- o QA- y la identificación por FICTICIO-. El servidor vuelve a validar ambas marcas.</p>
    {inp('code','Código interno','text',true,{maxLength:20})}
    {sel('documentType','Tipo de identificación',catalogs.documentTypes??[])}
    {inp('documentNumber','Número de identificación','text',true,{maxLength:20,autoComplete:'off'})}
    {inp('givenNames','Nombres','text',true,{maxLength:80})}{inp('familyNames','Apellidos','text',true,{maxLength:80})}
    {sel('siteCode','Sede',catalogs.sites??[])}{sel('areaCode','Área / dependencia',catalogs.areas??[])}
    {sel('positionCode','Cargo',(catalogs.positions??[]).filter(p=>p.area===v['areaCode']))}
    {sel('contractType','Tipo de contrato',catalogs.contracts??[])}
    {inp('hireDate','Fecha de ingreso','date')}
    {sel('status','Estado laboral',[{code:'activo',label:'Activo'},{code:'retirado',label:'Retirado'}])}
    {inp('terminationDate','Fecha de retiro (obligatoria si está retirado)','date',v['status']==='retirado',{disabled:v['status']==='activo'})}
    {inp('managerCode','Código del jefe inmediato (obligatorio salvo máxima jerarquía)','text',false,{maxLength:20})}
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3"><Button type="submit" disabled={busy}>{id?'Guardar cambios':'Crear ficha'}</Button><Button type="button" variant="ghost" onClick={onDone}>Cancelar</Button>
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}</div>
  </form>;
}

export function RetireEmployee({id,hireDate}:{id:string;hireDate:string}){
  const retire=useServerFn(retireEmployee); const client=useQueryClient();
  const [open,setOpen]=useState(false); const [date,setDate]=useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  if(!open)return <Button variant="destructive" onClick={()=>setOpen(true)}>Dar de baja</Button>;
  async function confirm(){if(!date){setError(msg('terminationRequired'));return;}setBusy(true);setError('');try{const r=await retire({data:{id,terminationDate:date}});if(!r.ok){setError(msg(r.error));return;}
    await client.invalidateQueries({queryKey:['alfarh','employees']});setOpen(false);}catch{setError('No se pudo dar de baja la ficha.');}finally{setBusy(false);}}
  return <div role="dialog" aria-modal="false" aria-labelledby="retire-h" className="w-full max-w-sm rounded-lg border bg-card p-4 text-left">
    <h3 id="retire-h" className="font-medium">Confirmar baja lógica</h3><p className="mt-1 text-sm text-muted-foreground">La ficha y su historial se conservan; el estado pasa a Retirado.</p>
    <label htmlFor="retire-date" className="mt-3 block text-sm">Fecha de retiro (obligatoria)</label><Input id="retire-date" type="date" required min={hireDate} value={date} onChange={e=>setDate(e.target.value)}/>
    {error&&<p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    <div className="mt-3 flex gap-2"><Button variant="destructive" disabled={busy} onClick={confirm}>Confirmar baja</Button><Button variant="ghost" onClick={()=>setOpen(false)}>Cancelar</Button></div></div>;
}

export function EmployeeImport(){
  const run=useServerFn(importEmployees); const client=useQueryClient();
  const [text,setText]=useState(''); const [note,setNote]=useState(''); const [rows,setRows]=useState<ImportRow[]|null>(null);
  const [result,setResult]=useState<ImportResult|null>(null); const [key,setKey]=useState(()=>crypto.randomUUID()); const [busy,setBusy]=useState(false);
  async function call(commit:boolean,payload:ImportRow[]){setBusy(true);setNote('');try{const r=await run({data:{idempotencyKey:key,rows:payload,commit}});
    if(!r.ok){setNote(msg(r.error));return;}setResult(r);
    if(commit){setNote(r.replayed?`Este lote ya fue procesado: ${r.accepted} aceptadas, ${r.rejected} rechazadas. No se duplicó ningún registro.`:`Lote confirmado: ${r.accepted} filas creadas, ${r.rejected} rechazadas.`);await client.invalidateQueries({queryKey:['alfarh','employees']});}
    else setNote(`Vista previa: ${r.accepted} filas válidas y ${r.rejected} con errores. Nada se ha guardado todavía.`);}catch{setNote('No se pudo procesar el lote.');}finally{setBusy(false);}}
  async function preview(e:FormEvent){e.preventDefault();setResult(null);const p=parseEmployeeCsv(text);if(!p.ok){setNote(p.error);setRows(null);return;}setRows(p.rows);setKey(crypto.randomUUID());await call(false,p.rows);}
  async function onFile(f:File|undefined){if(!f)return;if(f.size>200_000){setNote('Archivo demasiado grande (máx. 200 KB).');return;}setText(await f.text());}
  return <div className="space-y-3"><form onSubmit={preview} className="space-y-3">
    <p className="text-sm text-muted-foreground">CSV de 1 a 100 filas, separado por coma o punto y coma, columnas en cualquier orden: {IMPORT_COLUMNS.join(', ')}. Se admiten también nombres en español (código, nombres, apellidos, sede, área, cargo, contrato, fecha ingreso, estado, fecha retiro, jefe). El jefe puede ser una fila anterior del mismo lote.</p>
    <p className="border-l-4 border-warning bg-warning/10 p-3 text-sm">Solo filas ficticias: cada código debe comenzar por ALFA- o QA- y cada identificación por FICTICIO-. La importación conserva vista previa, rechazos e idempotencia.</p>
    <label htmlFor="csv-file" className="block text-sm">Archivo CSV</label><input id="csv-file" type="file" accept=".csv,text/csv" onChange={e=>onFile(e.target.files?.[0])} className="text-sm"/>
    <label htmlFor="csv" className="block text-sm">Contenido</label><textarea id="csv" className="h-36 w-full rounded-md border bg-background p-2 font-mono text-xs" value={text} onChange={e=>{setText(e.target.value);setRows(null);setResult(null);}}/>
    <Button type="submit" disabled={busy||!text.trim()}>Vista previa</Button></form>
    {note&&<p role="status" className="text-sm">{note}</p>}
    {result?.rows&&result.rows.length>0&&<div className="max-h-72 overflow-auto border-y"><table className="w-full text-left text-sm"><caption className="sr-only">Resultado por fila</caption><thead className="sticky top-0 bg-muted"><tr><th className="p-2">Fila</th><th className="p-2">Código</th><th className="p-2">Resultado</th></tr></thead>
      <tbody>{result.rows.map(r=><tr key={r.row} className="border-t"><td className="p-2 tabular-nums">{r.row}</td><td className="p-2 font-mono text-xs">{r.code}</td><td className={'p-2 '+(r.ok?'text-success':'text-destructive')}>{r.ok?(result.preview?'Válida':'Creada'):msg(r.error??undefined)}</td></tr>)}</tbody></table></div>}
    {result?.preview&&rows&&(result.accepted??0)>0&&<Button disabled={busy} onClick={()=>call(true,rows)}>Confirmar importación de {result.accepted} filas válidas</Button>}
  </div>;
}
