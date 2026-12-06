import { useState, type FormEvent } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { LockKeyhole, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { z } from 'zod';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { signIn } from '@/lib/security.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AcademicNotice } from './AcademicNotice';
import { useSuspenseQuery } from '@tanstack/react-query';
import { brandQuery } from '@/lib/company-query';
const loginSchema=z.object({email:z.string().trim().email(),password:z.string().min(1).max(1024)});
export function AuthForm(){
  const {data:brand}=useSuspenseQuery(brandQuery);
  const navigate=useNavigate();const login=useServerFn(signIn);const search=useSearch({strict:false}) as {expired?:string};
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [show,setShow]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function submit(event:FormEvent){event.preventDefault();setError('');const parsed=loginSchema.safeParse({email,password});if(!parsed.success){setError('Revisa el correo y la contraseña.');return;}setBusy(true);
    try{const gate=await login({data:parsed.data});if(!gate.ok){setError(gate.error);return;}const result=await supabase.auth.setSession({access_token:gate.accessToken,refresh_token:gate.refreshToken});if(result.error){setError('No se pudo iniciar sesión. Inténtalo nuevamente.');return;}setPassword('');await navigate({to:'/dashboard'});}catch{setError('No hay conexión. Inténtalo nuevamente.');}finally{setBusy(false);}
  }
  return <main className="min-h-screen bg-background"><header className="flex flex-wrap items-center gap-4 border-b px-6 py-5">{brand.logoUrl&&<img src={brand.logoUrl} alt={brand.legalName} className="h-10 max-w-36 object-contain"/>}<span className="font-display text-2xl font-semibold text-institutional">{brand.appName}</span><span className="text-sm text-muted-foreground">{brand.tradeName||brand.legalName}</span></header><div className="mx-auto max-w-lg px-6 py-16 sm:py-24"><div className="mb-8"><AcademicNotice/></div><div className="mb-6 flex h-12 w-12 items-center justify-center rounded-md bg-accent text-primary"><LockKeyhole aria-hidden="true"/></div><h1 className="font-display text-3xl font-semibold text-institutional">Iniciar sesión</h1><form onSubmit={submit} className="mt-8 space-y-5"><div><label htmlFor="email" className="mb-2 block text-sm font-medium">Correo electrónico</label><Input id="email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></div><div><label htmlFor="password" className="mb-2 block text-sm font-medium">Contraseña</label><div className="relative"><Input id="password" className="pr-12" type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/><Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0" aria-label={show?'Ocultar contraseña':'Mostrar contraseña'} title={show?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</Button></div></div>{!error&&search.expired&&<p role="status" className="text-sm text-muted-foreground">Tu sesión terminó. Inicia sesión nuevamente.</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" size="lg" disabled={busy} type="submit">{busy?'Iniciando sesión…':'Ingresar'}<ArrowRight/></Button></form><p className="mt-8 border-t pt-5 text-sm text-muted-foreground">Cuentas administradas por TI · Registro público deshabilitado</p></div><footer className="px-6 pb-6 text-center text-xs text-muted-foreground">{brand.appName} · Versión Beta</footer></main>;
}
