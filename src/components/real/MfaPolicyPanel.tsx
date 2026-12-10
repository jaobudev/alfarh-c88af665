import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Section, Msg, QueryFeedback } from '@/components/modules/kit';
import { ask } from '@/components/modules/dialogs';
import { readMfaPolicy, saveMfaPolicy } from '@/lib/mfa-policy.functions';
import { mfaRoles, mfaRoleLabels, MFA_ENTERPRISE_FLOOR, checkMfaPolicyChange, type MfaPolicyView, type MfaRole } from '@/domain/mfa-policy';

/** DEC-09.05 — TI only. Obligation is separate from enrolled factors; nothing here removes or resets a factor. */
export function MfaPolicyPanel(){
  const read=useServerFn(readMfaPolicy);
  const q=useQuery({queryKey:['mfa-policy'],queryFn:()=>read(),retry:false});
  return <Section title="Verificación en dos pasos por rol"><QueryFeedback query={q}/>{q.data&&<PolicyForm key={q.data.revision+String(q.data.stepUp)} view={q.data}/>}</Section>;
}

function PolicyForm({view}:{view:MfaPolicyView}){
  const cache=useQueryClient();const save=useServerFn(saveMfaPolicy);
  const [roles,setRoles]=useState<MfaRole[]>(view.configured??[...MFA_ENTERPRISE_FLOOR]);
  const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
  const current=view.configured??[...MFA_ENTERPRISE_FLOOR];
  const check=checkMfaPolicyChange(current,roles,view.flexible);
  const relaxed=current.filter(r=>!roles.includes(r));
  function toggle(r:MfaRole,on:boolean){setMsg(null);setRoles(old=>on?[...new Set([...old,r])]:old.filter(x=>x!==r));}
  async function submit(e:FormEvent){e.preventDefault();if(check!=='ok')return;
    const answer=await ask({title:relaxed.length?'Flexibilizar verificación en dos pasos':'Guardar política de verificación',
      description:(relaxed.length?`Riesgo: ${relaxed.map(r=>mfaRoleLabels[r]).join(', ')} podrá(n) entrar sin segundo factor. Los factores ya inscritos no se borran y las operaciones de alto impacto seguirán pidiendo el código. `:'')+'El cambio queda auditado y puede revertirse desde esta misma pantalla.',
      confirmLabel:'Guardar política',destructive:relaxed.length>0,fields:[{id:'reason',label:'Motivo del cambio',kind:'textarea',minLength:10}]});
    if(!answer)return;setBusy(true);setMsg(null);
    try{const r=await save({data:{revision:view.revision,roles,reason:answer['reason']??''}});setMsg({ok:r.ok,text:r.ok?'Política guardada.':r.error??'No se aplicó.'});if(r.ok)await cache.invalidateQueries();}
    catch{setMsg({ok:false,text:'No se pudo confirmar el cambio. Recarga antes de reintentar.'});}finally{setBusy(false);}
  }
  return <>
    <p className="mb-3 text-sm text-muted-foreground">Define qué perfiles deben confirmar un código de su aplicación autenticadora al iniciar sesión. Ser obligatorio no es lo mismo que tener un factor inscrito: desmarcar un perfil no borra ni restablece factores, y quien ya tenga uno puede seguir usándolo.</p>
    {!view.valid&&<p role="alert" className="mb-3 text-sm text-destructive">La configuración guardada no es válida: se exige verificación a TI, RRHH, Jefatura y Dirección hasta corregirla.</p>}
    {!view.flexible&&<p className="mb-3 text-sm">Uso empresarial o sin excepción académica activa: TI, RRHH, Jefatura y Dirección deben mantenerse obligatorios.</p>}
    <form onSubmit={submit}><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="p-2">Perfil</th><th className="p-2">Obligatoria</th><th className="p-2">Vigente hoy</th><th className="p-2">Cuentas / con factor</th></tr></thead><tbody>
      {mfaRoles.map(r=>{const locked=!view.flexible&&MFA_ENTERPRISE_FLOOR.includes(r);return <tr key={r} className="border-b">
        <td className="p-2">{mfaRoleLabels[r]}</td>
        <td className="p-2"><Switch aria-label={'Verificación obligatoria para '+mfaRoleLabels[r]} checked={roles.includes(r)} disabled={busy||!view.stepUp||locked} onCheckedChange={v=>toggle(r,v)}/></td>
        <td className="p-2">{view.effective.includes(r)?'Obligatoria':'Opcional'}</td>
        <td className="p-2 tabular-nums">{view.accounts[r]??0} / {view.factors[r]??0}</td></tr>;})}
    </tbody></table></div>
    {relaxed.length>0&&<p className="mt-3 flex gap-2 text-sm text-destructive"><AlertTriangle className="size-4 shrink-0" aria-hidden="true"/>Reduce la protección de {relaxed.map(r=>mfaRoleLabels[r]).join(', ')}. Permitido solo con datos ficticios.</p>}
    {check==='floor'&&<p role="alert" className="mt-3 text-sm text-destructive">Fuera de la excepción académica no se puede quitar la obligatoriedad a perfiles privilegiados.</p>}
    {view.stepUp?<Button className="mt-4" disabled={busy||check!=='ok'}>Guardar política</Button>:null}<Msg m={msg}/></form>
    {!view.stepUp&&<StepUp/>}
    <details className="mt-6"><summary className="cursor-pointer text-sm text-muted-foreground">Historial de la política</summary><ul className="mt-3 divide-y text-sm">{view.history.map(h=><li key={h.recordedAt} className="py-2"><time className="text-muted-foreground">{new Date(h.recordedAt).toLocaleString('es-CO')}</time> · {(h.roles??[]).map(r=>mfaRoleLabels[r as MfaRole]??r).join(', ')||'Ninguno'}{h.reason&&<p className="text-xs text-muted-foreground">{h.reason}</p>}</li>)}{view.history.length===0&&<li className="py-2 text-muted-foreground">Sin cambios registrados desde la aprobación inicial.</li>}</ul></details>
  </>;
}

/** Step-up to AAL2 with an already enrolled factor; required for this policy and other high-impact operations. */
function StepUp(){
  const cache=useQueryClient();const [code,setCode]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function verify(e:FormEvent){e.preventDefault();setBusy(true);setError('');
    try{const f=await supabase.auth.mfa.listFactors();const factor=f.data?.totp.find(x=>x.status==='verified');
      if(!factor){setError('Tu cuenta no tiene un factor inscrito. Sin él no puedes cambiar esta política.');return;}
      const r=await supabase.auth.mfa.challengeAndVerify({factorId:factor.id,code:code.trim()});
      if(r.error){setError('Código incorrecto o vencido.');return;}setCode('');await cache.invalidateQueries();}
    finally{setBusy(false);}}
  return <form onSubmit={verify} className="mt-4 max-w-sm space-y-3 rounded border p-4"><p className="text-sm">Para editar confirma tu código de verificación en dos pasos.</p>
    <label htmlFor="stepup-code" className="block text-sm font-medium">Código de 6 dígitos</label><Input id="stepup-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} required/>
    <Button type="submit" disabled={busy}>Confirmar código</Button>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}</form>;
}
