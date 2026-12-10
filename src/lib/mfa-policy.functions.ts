import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { mfaPolicyView, mfaPolicyChange } from '@/domain/mfa-policy';
const denied=z.object({ok:z.literal(false),error:z.string().optional()});
/** TI read; the RPC enforces TI, valid session and the role's MFA policy. */
export const readMfaPolicy=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const r=await context.supabase.rpc('security_mfa_policy_view');
  if(r.error)throw new Error('No se pudo consultar la política de verificación en dos pasos.');
  const d=denied.safeParse(r.data);if(d.success)throw new Error(d.data.error??'Acceso denegado.');
  return mfaPolicyView.parse(r.data);
});
/** TI write; the RPC enforces explicit AAL2 step-up, reason, revision and the enterprise floor. */
export const saveMfaPolicy=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>mfaPolicyChange.parse(d)).handler(async({context,data})=>{
  if(context.claims.aal!=='aal2')return {ok:false as const,error:'Confirma tu verificación en dos pasos antes de cambiar esta política.'};
  const r=await context.supabase.rpc('security_mfa_policy_save',{_revision:data.revision,_roles:data.roles,_reason:data.reason});
  if(r.error){console.error('[mfa.policy] code=%s',r.error.code);return {ok:false as const,error:'No se pudo guardar la política. No se aplicó ningún cambio.'};}
  return z.object({ok:z.boolean(),error:z.string().optional()}).parse(r.data);
});
