import { useEffect,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Download,Users,UserPlus,ChevronRight } from 'lucide-react';
import { academicAccountManifest,provisionAccountsBatch } from '@/lib/security.functions';
import { ROLE_LABELS } from '@/domain/accounts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Section,Msg } from '@/components/modules/kit';
import { confirmAsk } from '@/components/modules/dialogs';
import { downloadCredentials } from './AccountForm';

type Entry={email:string;role:'ti'|'rrhh'|'jefe'|'direccion'|'empleado';employeeCode:string|null;displayName:string};
type Credential={email:string;role:Entry['role'];employeeCode:string|null;temporaryPassword:string};
export function AccountProvisioning(){
 const manifestFn=useServerFn(academicAccountManifest);const batchFn=useServerFn(provisionAccountsBatch);const client=useQueryClient();
 const [manifest,setManifest]=useState<Entry[]>([]);const [selected,setSelected]=useState<Set<string>>(new Set());const [credentials,setCredentials]=useState<Credential[]>([]);const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);const [busy,setBusy]=useState(false);const [processed,setProcessed]=useState(0);const [query,setQuery]=useState('');
 useEffect(()=>{if(!busy&&!credentials.length)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[busy,credentials.length]);
 async function prepare(initial:boolean){
  setBusy(true);setMessage(null);try{const result=await manifestFn();if(!result.ok){setMessage({ok:false,text:result.error});return;}setManifest(result.entries);setSelected(new Set(result.entries.filter(e=>!initial||e.role!=='empleado'||e.employeeCode==='ALFA-176').map(e=>e.email)));setProcessed(0);}catch(e){setMessage({ok:false,text:e instanceof Error?e.message:'No se pudo preparar la lista.'});}finally{setBusy(false);}
 }
 async function read(file:File|undefined){
  if(!file)return;try{const data:unknown=JSON.parse(await file.text());if(!Array.isArray(data)||!data.length||data.length>193)throw new Error();const entries=data as Entry[];if(entries.some(e=>!e.email||!e.displayName||!['rrhh','direccion','jefe','empleado'].includes(e.role)))throw new Error();setManifest(entries);setSelected(new Set(entries.map(e=>e.email)));}catch{setMessage({ok:false,text:'Lista no válida. Usa un archivo de 1 a 193 cuentas no TI.'});}
 }
 async function provision(){
  const entries=manifest.filter(e=>selected.has(e.email));if(!entries.length)return;
  if(!await confirmAsk(`¿Crear o conciliar ${entries.length} cuentas?`,'Las contraseñas nuevas estarán disponibles una sola vez. Conserva esta página abierta hasta descargarlas.','Crear cuentas'))return;
  setBusy(true);setMessage(null);setProcessed(0);const collected:Credential[]=[];let skipped=0;
  try{for(const entry of entries){const result=await batchFn({data:{entries:[entry]}});if(!result.ok)throw new Error(result.error);collected.push(...result.created);skipped+=result.skipped.length;setCredentials([...collected]);setProcessed(collected.length+skipped);}setMessage({ok:true,text:`${collected.length} cuentas creadas y ${skipped} existentes conciliadas. ${collected.length?'Descarga sus credenciales ahora.':''}`});}
  catch(e){setMessage({ok:false,text:`${e instanceof Error?e.message:'No se pudo completar el lote.'} ${collected.length} creadas y ${skipped} existentes conciliadas antes de detenerse.${collected.length?' Descarga las credenciales conservadas antes de salir.':''}`});}
  finally{setBusy(false);await client.invalidateQueries({queryKey:['accounts']});await client.invalidateQueries({queryKey:['mod','users']});}
 }
 const visible=manifest.filter(e=>`${e.displayName} ${e.email} ${e.employeeCode??''}`.toLowerCase().includes(query.toLowerCase()));const count=manifest.filter(e=>selected.has(e.email)).length;
 return <Section title="Crear cuentas en grupo"><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy||credentials.length>0} onClick={()=>void prepare(true)}><UserPlus/>Crear cuentas iniciales</Button><Button variant="outline" disabled={busy||credentials.length>0} onClick={()=>void prepare(false)}><Users/>Crear usuarios en lote</Button></div>
  {manifest.length>0&&<div className="mt-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-medium">Selección de cuentas · {count} de {manifest.length}</h3><Input className="max-w-sm" aria-label="Filtrar cuentas del lote" placeholder="Nombre o código" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="max-h-72 overflow-auto border-y"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-muted"><tr><th className="p-3"><Checkbox aria-label="Seleccionar todas las cuentas visibles" disabled={busy} checked={visible.length>0&&visible.every(e=>selected.has(e.email))} onCheckedChange={v=>setSelected(old=>{const next=new Set(old);visible.forEach(e=>v?next.add(e.email):next.delete(e.email));return next;})}/></th><th className="p-3">Cuenta</th><th className="p-3">Rol</th><th className="p-3">Ficha</th></tr></thead><tbody>{visible.map(e=><tr key={e.email} className="border-t"><td className="p-3"><Checkbox aria-label={`Seleccionar ${e.displayName}`} disabled={busy} checked={selected.has(e.email)} onCheckedChange={v=>setSelected(old=>{const next=new Set(old);if(v)next.add(e.email);else next.delete(e.email);return next;})}/></td><td className="p-3"><p>{e.displayName}</p><p className="text-xs text-muted-foreground">{e.email}</p></td><td className="p-3">{ROLE_LABELS[e.role]}</td><td className="p-3">{e.employeeCode??'—'}</td></tr>)}</tbody></table></div><div className="mt-3 flex flex-wrap items-center gap-3"><Button disabled={busy||!count||credentials.length>0} onClick={()=>void provision()}><ChevronRight/>{busy?'Procesando…':`Crear o conciliar ${count} cuentas`}</Button><span className="text-xs text-muted-foreground">{manifest.length} cuentas previstas + TI existente = {manifest.length+1}</span></div>{busy&&<div role="status" className="mt-3"><progress className="w-full" max={count} value={processed}/><p className="text-sm">{processed} de {count} cuentas procesadas</p></div>}</div>}
  {credentials.length>0&&<div className="mt-4 border-l-4 border-warning bg-warning/10 p-4"><p className="text-sm">{credentials.length} credenciales temporales disponibles. No cierres esta página antes de descargarlas.</p><Button className="mt-3" disabled={busy} onClick={()=>{downloadCredentials('alfarh-credenciales-temporales.json',credentials);setCredentials([]);setMessage({ok:true,text:'Descarga realizada. Las contraseñas fueron retiradas de esta pantalla.'});}}><Download/>Descargar una sola vez</Button></div>}
  <Msg m={message}/>
  <details className="mt-5 border-t pt-3"><summary className="cursor-pointer text-sm text-muted-foreground">Opciones avanzadas</summary><div className="mt-3 flex flex-wrap gap-3">{manifest.length>0&&<Button variant="ghost" disabled={busy} onClick={()=>downloadCredentials('alfarh-manifiesto-sin-contrasenas.json',manifest)}><Download/>Lista sin contraseñas</Button>}<div><label htmlFor="account-manifest" className="mb-1 block text-xs">Importar lista JSON</label><Input id="account-manifest" type="file" accept="application/json,.json" disabled={busy||credentials.length>0} onChange={e=>void read(e.target.files?.[0])}/></div></div></details>
 </Section>;
}
