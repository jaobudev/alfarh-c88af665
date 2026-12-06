import { useState,type FormEvent,type ReactNode } from 'react';
import { useQuery,useQueryClient,useSuspenseQuery } from '@tanstack/react-query';
import { brandQuery } from '@/lib/company-query';
import { useServerFn } from '@tanstack/react-start';
import { ShieldCheck,KeyRound } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { securityQuery } from '@/lib/security-query';
import { changeInitialPassword, completeManualTiBootstrap } from '@/lib/security.functions';
import { nextSecurityStep } from '@/domain/security';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function SecurityGate({children}:{children:ReactNode}){
  const query=useQuery(securityQuery);
  if(query.isPending)return <p role="status">Verificando seguridad de la sesión…</p>;
  if(query.isError)return <p role="alert" className="text-destructive">No se pudo verificar tu sesión. Vuelve a iniciar sesión.</p>;
  if(query.data.session==='valid'&&query.data.bootstrapEligible)return <TiBootstrapStep/>;
  const step=nextSecurityStep(query.data);
  if(step==='mfa')return <MfaStep/>;
  if(step==='password')return <PasswordStep/>;
  if(step==='signed_out')return <p role="alert">Tu sesión expiró. Vuelve a iniciar sesión.</p>;
  if(!query.data.ready)return <section role="alert" className="max-w-xl border-l-4 border-warning bg-warning/10 p-5"><ShieldCheck className="mb-3 text-warning-foreground" aria-hidden="true"/><h1 className="font-display text-xl font-semibold">Acceso no habilitado</h1><p className="mt-2 text-sm text-muted-foreground">{query.data.academicException==='revoked'?'La excepción académica fue revocada. Tus datos sintéticos se conservan, pero el acceso está cerrado.':'La cuenta completó los pasos de seguridad, pero no tiene una habilitación académica activa ni evidencia empresarial aprobada.'}</p></section>;
  return <>{children}</>;
}

function TiBootstrapStep(){
  const client=useQueryClient();const bootstrap=useServerFn(completeManualTiBootstrap);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function link(){setBusy(true);setError('');try{const result=await bootstrap();if(!result.ok){setError(result.error);return;}await client.invalidateQueries();}catch{setError('No se pudo vincular la cuenta TI.');}finally{setBusy(false);}}
  return <section className="max-w-xl"><ShieldCheck className="mb-3 text-primary" aria-hidden="true"/><h1 className="font-display text-2xl font-semibold">Vincular el bootstrap TI</h1><p className="mt-2 text-sm text-muted-foreground">La cuenta manual tiene el correo TI autorizado y todavía no tiene rol. Al continuar se vincula sin leer ni cambiar tu contraseña; después deberás configurar TOTP y completar el cambio inicial.</p><Button className="mt-6" disabled={busy} onClick={link}>Vincular cuenta TI</Button>{error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}</section>;
}

function MfaStep(){
  const client=useQueryClient();
  const {data:brand}=useSuspenseQuery(brandQuery);
  const [enroll,setEnroll]=useState<{factorId:string;qr:string;secret:string}|null>(null);
  const [code,setCode]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function start(){setBusy(true);setError('');try{
    const factors=await supabase.auth.mfa.listFactors();
    const verified=factors.data?.totp.find(f=>f.status==='verified');
    if(verified){setEnroll({factorId:verified.id,qr:'',secret:''});return;}
    for(const f of factors.data?.all??[])if(f.status==='unverified')await supabase.auth.mfa.unenroll({factorId:f.id});
    const r=await supabase.auth.mfa.enroll({factorType:'totp',friendlyName:brand.appName,issuer:brand.appName});
    if(r.error)throw r.error;setEnroll({factorId:r.data.id,qr:r.data.totp.qr_code,secret:r.data.totp.secret});
  }catch{setError('No se pudo iniciar la verificación en dos pasos.');}finally{setBusy(false);}}
  async function verify(e:FormEvent){e.preventDefault();if(!enroll)return;setBusy(true);setError('');
    const r=await supabase.auth.mfa.challengeAndVerify({factorId:enroll.factorId,code:code.trim()});
    setBusy(false);if(r.error){setError('Código incorrecto o vencido.');return;}
    setCode('');await client.invalidateQueries();}
  return <section className="max-w-xl"><ShieldCheck className="mb-3 text-primary" aria-hidden="true"/><h1 className="font-display text-2xl font-semibold">Verificación en dos pasos obligatoria</h1>
    <p className="mt-2 text-sm text-muted-foreground">Tu perfil requiere una aplicación autenticadora (TOTP) antes de continuar.</p>
    {!enroll?<Button className="mt-6" onClick={start} disabled={busy}>Continuar</Button>:<form onSubmit={verify} className="mt-6 space-y-4">
      {enroll.qr&&<><img src={enroll.qr} alt="Código QR para tu aplicación autenticadora" width={180} height={180}/><p className="text-sm">Clave manual: <code className="break-all font-mono">{enroll.secret}</code></p></>}
      <div><label htmlFor="totp" className="mb-2 block text-sm font-medium">Código de 6 dígitos</label><Input id="totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} required/></div>
      <Button type="submit" disabled={busy}>Verificar</Button></form>}
    {error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}</section>;
}

function PasswordStep(){
  const client=useQueryClient();const change=useServerFn(changeInitialPassword);
  const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent){e.preventDefault();setError('');if(password!==confirm){setError('Las contraseñas no coinciden.');return;}
    setBusy(true);try{const r=await change({data:{password}});if(!r.ok){setError(r.error);if(r.stage==='finalize'||r.stage==='session'){await supabase.auth.signOut();client.clear();}return;}setPassword('');setConfirm('');await supabase.auth.signOut();client.clear();window.location.assign('/auth');}catch{setError('No se pudo contactar al servidor. Tu contraseña podría no haber cambiado: inicia sesión con la actual y, si falla, con la nueva.');}finally{setBusy(false);}}
  return <section className="max-w-xl"><KeyRound className="mb-3 text-primary" aria-hidden="true"/><h1 className="font-display text-2xl font-semibold">Cambia tu contraseña inicial</h1>
    <p className="mt-2 text-sm text-muted-foreground">Mínimo 12 caracteres. Es obligatorio antes de acceder a información laboral.</p>
    <form onSubmit={submit} className="mt-6 space-y-4"><div><label htmlFor="new-password" className="mb-2 block text-sm font-medium">Nueva contraseña</label><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>
      <div><label htmlFor="confirm-password" className="mb-2 block text-sm font-medium">Confirmar contraseña</label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></div>
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<Button type="submit" disabled={busy}>Guardar contraseña</Button></form></section>;
}
