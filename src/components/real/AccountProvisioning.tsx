import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Download, FileJson, ShieldOff, Upload } from 'lucide-react';
import { academicAccountManifest, provisionAccountsBatch, revokeAcademicException } from '@/lib/security.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Section, Msg } from '@/components/modules/kit';
import { ask, confirmAsk } from '@/components/modules/dialogs';

type Entry={email:string;role:'ti'|'rrhh'|'jefe'|'direccion'|'empleado';employeeCode:string|null;displayName:string};
type Credential={email:string;role:Entry['role'];employeeCode:string|null;temporaryPassword:string};
type Message={ok:boolean;text:string}|null;

function saveJson(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function AccountProvisioning(){
  const manifestFn=useServerFn(academicAccountManifest);const batchFn=useServerFn(provisionAccountsBatch);const revokeFn=useServerFn(revokeAcademicException);const client=useQueryClient();
  const [manifest,setManifest]=useState<Entry[]>([]);const [credentials,setCredentials]=useState<Credential[]>([]);const [message,setMessage]=useState<Message>(null);const [busy,setBusy]=useState(false);const [progress,setProgress]=useState('');
  async function prepare(){
    setBusy(true);setMessage(null);setCredentials([]);try{const result=await manifestFn();if(!result.ok){setMessage({ok:false,text:result.error});return;}setManifest(result.entries);setMessage({ok:true,text:`Manifiesto preparado: ${result.entries.length} cuentas, más la cuenta TI del bootstrap. ALFA-176 conserva ${result.teamSize} subordinados.`});}catch{setMessage({ok:false,text:'No se pudo preparar el manifiesto.'});}finally{setBusy(false);}
  }
  async function readManifest(file:File|undefined){
    if(!file)return;setMessage(null);setCredentials([]);try{const parsed=JSON.parse(await file.text()) as unknown;if(!Array.isArray(parsed)||parsed.length<1||parsed.length>193)throw new Error();setManifest(parsed as Entry[]);setMessage({ok:true,text:`Manifiesto cargado: ${parsed.length} cuentas. El servidor validará cada identidad antes de crearla.`});}catch{setManifest([]);setMessage({ok:false,text:'El archivo debe contener una lista JSON de 1 a 193 cuentas.'});}
  }
  async function provision(){
    if(!manifest.length)return;
    if(!await confirmAsk('¿Crear las cuentas del manifiesto?','Se generarán contraseñas temporales independientes. No cierres ni recargues esta página hasta descargar el archivo una vez.','Crear cuentas'))return;
    setBusy(true);setMessage(null);setCredentials([]);const collected:Credential[]=[];let skipped=0;
    try{
      const chunks=Math.ceil(manifest.length/25);
      for(let index=0;index<chunks;index++){
        setProgress(`Procesando grupo ${index+1} de ${chunks}…`);
        const result=await batchFn({data:{entries:manifest.slice(index*25,(index+1)*25)}});
        if(!result.ok)throw new Error(result.error);
        collected.push(...result.created);skipped+=result.skipped.length;setCredentials([...collected]);
      }
      setMessage({ok:true,text:`Proceso terminado: ${collected.length} cuentas nuevas y ${skipped} ya existentes conciliadas. Descarga ahora las credenciales; se borrarán de esta pantalla después.`});
    }catch(error){setMessage({ok:false,text:`${error instanceof Error?error.message:'No se pudo completar el proceso.'} ${collected.length?`Hay ${collected.length} credenciales de grupos anteriores pendientes de descarga.`:''}`});}
    finally{setBusy(false);setProgress('');await client.invalidateQueries({queryKey:['mod','users']});}
  }
  function downloadOnce(){
    if(!credentials.length)return;
    saveJson('alfarh-credenciales-temporales.json',credentials.map(c=>({email:c.email,role:c.role,employeeCode:c.employeeCode,temporaryPassword:c.temporaryPassword,requiresPasswordChange:true})));
    setCredentials([]);setMessage({ok:true,text:'Descarga realizada y contraseñas retiradas de la pantalla. Entrega el archivo por un canal privado y elimínalo después.'});
  }
  async function revoke(){
    const values=await ask({title:'Revocar el acceso académico',confirmLabel:'Revocar acceso',destructive:true,fields:[{id:'reason',label:'Motivo de la revocación',kind:'textarea',minLength:10}]});
    const reason=values?.['reason'];if(!reason)return;
    if(!await confirmAsk('Confirmar revocación inmediata','Se cerrarán las sesiones y se deshabilitarán las tareas académicas. Los datos sintéticos se conservan.','Revocar ahora',true))return;
    setBusy(true);try{const result=await revokeFn({data:{reason}});setMessage({ok:result.ok,text:result.ok?'Excepción revocada. El acceso y las tareas quedaron cerrados.':result.error});if(result.ok)setCredentials([]);}catch{setMessage({ok:false,text:'No se pudo revocar la excepción.'});}finally{setBusy(false);}
  }
  return <>
    <Section title="Aprovisionamiento académico de 193 cuentas">
      <p className="mb-4 text-sm text-muted-foreground">La cuenta TI única se crea por bootstrap. Este lote contiene RRHH, Dirección, Jefatura de ALFA-176 y 190 cuentas Empleado. Cada cuenta tiene un solo rol, contraseña aleatoria independiente y cambio inicial obligatorio; los cuatro perfiles privilegiados exigen MFA.</p>
      <div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={busy} onClick={prepare}><FileJson/>Preparar manifiesto</Button>{manifest.length>0&&<Button variant="ghost" disabled={busy} onClick={()=>saveJson('alfarh-manifiesto-sin-contrasenas.json',manifest)}><Download/>Descargar manifiesto sin contraseñas</Button>}</div>
      <div className="mt-4 max-w-xl"><label htmlFor="account-manifest" className="mb-2 block text-sm font-medium">Importar manifiesto JSON</label><Input id="account-manifest" type="file" accept="application/json,.json" disabled={busy} onChange={e=>void readManifest(e.target.files?.[0])}/></div>
      {manifest.length>0&&<div className="mt-4"><Button disabled={busy||credentials.length>0} onClick={provision}><Upload/>Crear o conciliar {manifest.length} cuentas</Button>{progress&&<p role="status" className="mt-2 text-sm">{progress}</p>}</div>}
      {credentials.length>0&&<div className="mt-4 border-l-4 border-warning bg-warning/10 p-4"><p className="text-sm font-medium">{credentials.length} credenciales están solo en memoria en esta pantalla.</p><Button className="mt-3" disabled={busy} onClick={downloadOnce}><Download/>Descargar una sola vez</Button></div>}
      <Msg m={message}/>
    </Section>
    <Section title="Revocación de la excepción académica"><p className="mb-3 text-sm text-muted-foreground">No borra datos ni cuentas. Cierra el acceso de aplicación, revoca sesiones y deshabilita las tareas inmediatamente. Reactivar exige una nueva autorización humana.</p><Button variant="destructive" disabled={busy} onClick={revoke}><ShieldOff/>Revocar acceso académico</Button></Section>
  </>;
}
