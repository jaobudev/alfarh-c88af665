import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { revokeAcademicException } from '@/lib/security.functions';
import { useIdentity,Msg } from '@/components/modules/kit';
import { Button } from '@/components/ui/button';
import { ask,confirmAsk } from '@/components/modules/dialogs';

export const ACADEMIC_NOTICE='Entorno académico — datos ficticios — SEG-02 pendiente';

export function AcademicNotice(){
  return <Link to="/plataforma/permisos" title={ACADEMIC_NOTICE} className="inline-flex items-center gap-2 rounded border border-warning/40 bg-warning/10 px-2 py-1 text-xs text-warning-foreground"><span className="size-1.5 shrink-0 rounded-full bg-warning"/>Datos de demostración</Link>;
}

export function AcademicSecurityPanel(){
  const me=useIdentity();const revoke=useServerFn(revokeAcademicException);const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
  async function run(){const v=await ask({title:'Revocar acceso académico',description:'Cierra las sesiones y tareas sin borrar los datos.',confirmLabel:'Continuar',destructive:true,fields:[{id:'reason',label:'Motivo',kind:'textarea',minLength:10}]});if(!v?.['reason'])return;if(!await confirmAsk('Confirmar revocación','El acceso se cerrará inmediatamente.','Revocar acceso',true))return;setBusy(true);try{const r=await revoke({data:{reason:v['reason']}});setMsg({ok:r.ok,text:r.ok?'Acceso académico revocado.':r.error});}catch{setMsg({ok:false,text:'No se pudo revocar el acceso.'});}finally{setBusy(false);}}
  return <section className="mb-6 border-y py-5"><h2 className="font-display text-xl">Entorno académico</h2><p className="mt-2 text-sm">Datos ficticios · SEG-02 pendiente</p><p className="mt-2 max-w-3xl text-sm text-muted-foreground">La excepción académica permanece separada de la evidencia empresarial. El acceso requiere cuenta individual, verificación en dos pasos para roles privilegiados y sesión válida. No ingreses información real. El correo externo está deshabilitado.</p>{me.roles.includes('ti')&&<details className="mt-4"><summary className="cursor-pointer text-sm font-medium">Administración avanzada del acceso</summary><p className="my-3 text-sm text-muted-foreground">Revocar la excepción cierra sesiones y tareas; no elimina las cuentas ni los documentos.</p><Button variant="outline" disabled={busy} onClick={()=>void run()}>Revocar acceso académico</Button><Msg m={msg}/></details>}</section>;
}
