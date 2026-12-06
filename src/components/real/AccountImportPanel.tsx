import { useEffect,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Download,Upload } from 'lucide-react';
import { listAccounts,manageAccount } from '@/lib/accounts.functions';
import { provisionAccountsBatch } from '@/lib/security.functions';
import { AccountImportParser,type AccountImportRow,type AccountImportOutcome } from '@/domain/account-import';
import { AccountImportService,type ImportedCredential } from '@/application/account-import-service';
import { ROLE_LABELS } from '@/domain/accounts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Msg,Section } from '@/components/modules/kit';
import { confirmAsk } from '@/components/modules/dialogs';
import { downloadCredentials } from './AccountForm';

function saveText(name:string,body:string,type:string){
  const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function AccountImportPanel(){
  const client=useQueryClient();const list=useServerFn(listAccounts);const manage=useServerFn(manageAccount);const batch=useServerFn(provisionAccountsBatch);
  const [rows,setRows]=useState<AccountImportRow[]>([]);const [outcomes,setOutcomes]=useState<AccountImportOutcome[]>([]);
  const [credentials,setCredentials]=useState<ImportedCredential[]>([]);const [busy,setBusy]=useState(false);const [update,setUpdate]=useState(false);
  const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
  const locked=busy||credentials.length>0;
  useEffect(()=>{if(!locked)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[locked]);
  async function load(file:File|undefined){
    if(!file||locked)return;setRows([]);setOutcomes([]);setMessage(null);
    try{if(file.size>1024*1024)throw new Error('El archivo supera 1 MiB.');const format=file.name.toLowerCase().endsWith('.csv')?'csv':file.name.toLowerCase().endsWith('.json')?'json':null;if(!format)throw new Error('Selecciona un CSV o JSON.');
      setRows(new AccountImportParser().parse(await file.text(),format));
    }catch(e){setMessage({ok:false,text:e instanceof Error?e.message:'Archivo inválido.'});}
  }
  async function run(){
    if(locked||!rows.some(r=>r.entry))return;
    if(!await confirmAsk('¿Procesar las cuentas válidas?',update?'Solo se actualizarán nombres de cuentas existentes con rol y ficha coincidentes. Esto revoca sus sesiones. No se cambian contraseñas.':'Las cuentas existentes coincidentes se omiten; no se cambian sus contraseñas. Las credenciales nuevas estarán disponibles una sola vez.','Importar'))return;
    setBusy(true);setMessage(null);setOutcomes([]);
    const service=new AccountImportService({process:async(entry,updateNames)=>{
      const found=await list({data:{search:entry.email,role:'',state:'',page:1,pageSize:50}});
      if(found.total>50)throw new Error('La búsqueda no es concluyente.');
      const existing=found.items.find(x=>x.email.toLowerCase()===entry.email);
      if(existing){
        if(existing.role!==entry.role||existing.employeeCode!==entry.employeeCode)return {status:'error',detail:'Cuenta existente con rol o ficha diferente; revisar individualmente.'};
        if(!updateNames||existing.name===entry.displayName)return {status:'omitido',detail:'La cuenta ya existe. No se cambió su contraseña.'};
        const r=await manage({data:{action:'edit',userId:existing.id,name:entry.displayName,role:entry.role,employeeId:existing.employeeId}});
        return r.ok?{status:'actualizado',detail:'Nombre actualizado; sesiones revocadas.'}:{status:'error',detail:r.error??'No se aplicó el cambio.'};
      }
      const result=await batch({data:{entries:[entry]}});
      if(!result.ok)return {status:'error',detail:result.error};
      const created=result.created[0];
      if(created){if(created.role!==entry.role)throw new Error('Rol inesperado.');return {status:'creado',detail:'Cuenta creada; credencial temporal separada.',credential:{...created,role:entry.role}};}
      if(result.skipped.includes(entry.email))return {status:'omitido',detail:'Cuenta existente conciliada.'};
      throw new Error('Resultado no confirmado.');
    }});
    try{await service.run(rows,update,(results,secrets)=>{setOutcomes(results);setCredentials(secrets);});setMessage({ok:true,text:'Procesamiento terminado. Consulta el informe por fila.'});}
    finally{setBusy(false);await client.invalidateQueries({queryKey:['accounts']});}
  }
  const valid=rows.filter(r=>r.entry).length;
  return <Section title="Importar usuarios desde archivo">
    <p className="mb-3 text-sm text-muted-foreground">Descarga una plantilla, completa los datos y revisa las filas antes de crear las cuentas. Máximo 193 por archivo. No incluyas contraseñas.</p>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>saveText('plantilla-usuarios.csv',AccountImportParser.csvTemplate(),'text/csv;charset=utf-8')}><Download/>Plantilla CSV</Button><Button variant="outline" onClick={()=>saveText('plantilla-usuarios.json',AccountImportParser.jsonTemplate(),'application/json')}><Download/>Plantilla JSON</Button></div>
    <p className="my-2 text-xs text-muted-foreground">Campos: email, role (rrhh, jefe, empleado, direccion), employeeCode (obligatorio para empleado y jefe), displayName. Para RRHH y Dirección deja employeeCode vacío en CSV o null en JSON.</p>
    <label className="mt-3 block text-sm font-medium" htmlFor="users-import-file">Archivo de usuarios</label><Input id="users-import-file" type="file" accept=".csv,.json,text/csv,application/json" disabled={locked} onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/>
    {rows.length>0&&<><p className="my-3 text-sm">{valid} filas válidas · {rows.length-valid} con errores de formato. La vinculación se verificará en el servidor al importar.</p><div className="max-h-72 overflow-auto border"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr>{['Fila','Identificador','Rol / ficha','Validación'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.row} className="border-t"><td className="p-2">{r.row}</td><td className="p-2 break-all">{r.identifier||'—'}</td><td className="p-2">{r.entry?ROLE_LABELS[r.entry.role]+' · '+(r.entry.employeeCode??'Sin ficha'):'—'}</td><td className={'p-2 '+(r.error?'text-destructive':'text-success')}>{r.error??'Formato válido'}</td></tr>)}</tbody></table></div>
    <label className="my-3 flex items-center gap-2 text-sm"><Checkbox checked={update} disabled={locked} onCheckedChange={v=>setUpdate(v===true)}/>Actualizar nombres de cuentas coincidentes (sin cambiar roles, fichas ni contraseñas)</label>
    <Button disabled={locked||valid===0||outcomes.length>0} onClick={()=>void run()}><Upload/>Procesar {valid} filas válidas</Button>
    <Button className="ml-2" variant="ghost" disabled={locked} onClick={()=>{setRows([]);setOutcomes([]);setMessage(null);}}>Limpiar</Button></>}
    {busy&&<p role="status" className="my-3 text-sm">Procesadas {outcomes.length} de {rows.length} filas.</p>}
    {outcomes.length>0&&<div className="my-4"><p className="mb-2 text-sm">{(['creado','actualizado','omitido','error','no_procesado'] as const).map(s=>s+': '+outcomes.filter(r=>r.status===s).length).join(' · ')}</p><Button variant="outline" onClick={()=>saveText('resultado-importacion-usuarios.csv',AccountImportParser.outcomeCsv(outcomes),'text/csv;charset=utf-8')}><Download/>Informe de resultados y errores</Button></div>}
    {credentials.length>0&&<div className="my-3 border-l-4 border-warning bg-warning/10 p-4"><p className="text-sm">{credentials.length} credenciales temporales. Descárgalas de forma privada antes de salir.</p><Button className="mt-2" disabled={busy} onClick={()=>{downloadCredentials('credenciales-importacion.json',credentials);setCredentials([]);}}><Download/>Descargar credenciales una sola vez</Button></div>}
    <Msg m={message}/>
  </Section>;
}
