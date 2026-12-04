import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { GENERIC_LOGIN_ERROR, MAX_PASSWORD_LENGTH, securityStatusSchema } from '@/domain/security';

type LoginResult={ok:true;accessToken:string;refreshToken:string}|{ok:false;error:string};
/** Server login gate: atomic lock reservation, generic error, app session bound to the JWT session_id. */
export const signIn=createServerFn({method:'POST'}).inputValidator((d:unknown)=>z.object({email:z.string().trim().max(320),password:z.string().min(1).max(MAX_PASSWORD_LENGTH)}).parse(d)).handler(async({data}):Promise<LoginResult>=>{
  const {identifierHash,admin,publicAuthClient,sessionIdFromToken}=await import('./security.server');
  const db=await admin();const hash=identifierHash(data.email);
  const gate=await db.rpc('auth_login_begin',{_identifier_hash:hash});
  const allowed=!gate.error&&(gate.data as {allowed?:boolean}|null)?.allowed===true;
  if(!allowed)return {ok:false,error:GENERIC_LOGIN_ERROR};
  const auth=publicAuthClient();
  const result=await auth.auth.signInWithPassword({email:data.email.normalize('NFKC').trim().toLowerCase(),password:data.password});
  const session=result.data.session;const sid=session?sessionIdFromToken(session.access_token):null;
  if(result.error||!session||!sid){await db.rpc('auth_login_finish',{_identifier_hash:hash,_user_id:null as unknown as string,_session_id:null as unknown as string});return {ok:false,error:GENERIC_LOGIN_ERROR};}
  const finish=await db.rpc('auth_login_finish',{_identifier_hash:hash,_user_id:session.user.id,_session_id:sid});
  if(finish.error){await auth.auth.signOut();return {ok:false,error:GENERIC_LOGIN_ERROR};}
  return {ok:true,accessToken:session.access_token,refreshToken:session.refresh_token};
});

export const securityStatus=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data,error}=await context.supabase.rpc('security_status');
  if(error)throw new Error('No se pudo verificar tu sesión.');
  return securityStatusSchema.parse(data);
});

export const revokeSession=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data,error}=await context.supabase.rpc('app_session_revoke');
  return !error&&data===true;
});

/** Initial password change: valid app session, AAL2 when required, approved policy, then Auth update. */
export const changeInitialPassword=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({password:z.string().max(MAX_PASSWORD_LENGTH)}).parse(d)).handler(async({data,context})=>{
  const {approvedPasswordPolicy,admin}=await import('./security.server');
  const {checkPassword}=await import('@/domain/security');
  const status=securityStatusSchema.parse((await context.supabase.rpc('security_status')).data);
  if(status.session!=='valid')return {ok:false as const,error:'Tu sesión expiró. Inicia sesión de nuevo.'};
  if(status.mfaRequired&&status.aal!=='aal2')return {ok:false as const,error:'Primero confirma tu verificación en dos pasos.'};
  if(!status.mustChangePassword)return {ok:false as const,error:'No hay un cambio inicial pendiente.'};
  const policy=await approvedPasswordPolicy();const check=checkPassword(data.password,policy);
  if(check!=='ok')return {ok:false as const,error:`La contraseña debe tener al menos ${policy.minimumLength} caracteres.`};
  const db=await admin();
  const updated=await db.auth.admin.updateUserById(context.userId,{password:data.password});
  if(updated.error)return {ok:false as const,error:'No se pudo cambiar la contraseña. Usa una contraseña distinta.'};
  const done=await db.rpc('complete_initial_password_change',{_user_id:context.userId});
  if(done.error)throw new Error('No se pudo registrar el cambio.');
  return {ok:true as const};
});

const roleEnum=z.enum(['ti','rrhh','jefe','direccion','empleado']);
/** TI-only provisioning; blocked for definitive accounts until security.activation_evidence is approved. */
export const provisionAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({email:z.string().trim().email().max(320),role:roleEnum,employeeCode:z.string().trim().max(20).nullable(),displayName:z.string().trim().min(1).max(160)}).parse(d)).handler(async({data,context})=>{
  const {admin,approvedPasswordPolicy,temporaryPassword}=await import('./security.server');
  const db=await admin();
  const status=securityStatusSchema.parse((await context.supabase.rpc('security_status')).data);
  const roles=await db.from('user_roles').select('role').eq('user_id',context.userId);
  const isTi=(roles.data??[]).some(r=>r.role==='ti');
  const deny=async(reason:string)=>{await db.rpc('record_audit',{_actor:context.userId,_action:'identity.provision',_resource:'profiles',_resource_id:null as unknown as string,_outcome:'denied'});return {ok:false as const,error:reason};};
  if(!isTi||!status.ready)return deny('Tu cuenta no puede crear cuentas.');
  const evidence=await db.from('business_decisions').select('status').eq('key','security.activation_evidence').single();
  if(evidence.data?.status!=='approved')return deny('La creación de cuentas definitivas espera la evidencia de activación de seguridad.');
  const policy=await approvedPasswordPolicy();
  let employeeId:string|null=null;
  if(data.employeeCode){const e=await db.from('employees').select('id,status').eq('code',data.employeeCode).single();if(e.error||e.data.status!=='activo')return {ok:false as const,error:'Empleado activo no encontrado.'};employeeId=e.data.id;}
  const password=temporaryPassword(policy.minimumLength);
  const created=await db.auth.admin.createUser({email:data.email.toLowerCase(),password,email_confirm:true});
  if(created.error||!created.data.user)return {ok:false as const,error:'No se pudo crear la cuenta.'};
  const linked=await db.rpc('provision_identity',{_user_id:created.data.user.id,_role:data.role,_employee_id:employeeId as unknown as string,_display_name:data.displayName});
  if(linked.error){await db.auth.admin.deleteUser(created.data.user.id);return {ok:false as const,error:'No se pudo vincular la cuenta.'};}
  await db.rpc('record_audit',{_actor:context.userId,_action:'identity.provision',_resource:'profiles',_resource_id:created.data.user.id,_outcome:'changed'});
  // Returned once to the TI operator only; never logged or stored.
  return {ok:true as const,temporaryPassword:password};
});
