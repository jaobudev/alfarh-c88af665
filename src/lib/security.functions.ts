import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { GENERIC_LOGIN_ERROR, MAX_PASSWORD_LENGTH, securityStatusSchema } from '@/domain/security';

type LoginResult={ok:true;accessToken:string;refreshToken:string}|{ok:false;error:string};
/** Server login gate: atomic lock reservation, generic error, app session bound to the JWT session_id. */
export const signIn=createServerFn({method:'POST'}).inputValidator((d:unknown)=>z.object({email:z.string().trim().max(320),password:z.string().min(1).max(MAX_PASSWORD_LENGTH)}).parse(d)).handler(async({data}):Promise<LoginResult>=>{
  const {identifierHash,admin,publicAuthClient,sessionIdFromToken,accessGate}=await import('./security.server');
  const email=data.email.normalize('NFKC').trim().toLowerCase();
  const db=await admin();
  const mode=await accessGate(db);
  if(mode==='academic'){const ok=await db.rpc('academic_identity_allowed',{_email:email,_role:null as unknown as 'ti'});if(ok.error||ok.data!==true)return {ok:false,error:GENERIC_LOGIN_ERROR};}
  const hash=identifierHash(email);
  const gate=await db.rpc('auth_login_begin',{_identifier_hash:hash});
  const allowed=!gate.error&&(gate.data as {allowed?:boolean}|null)?.allowed===true;
  if(!allowed)return {ok:false,error:GENERIC_LOGIN_ERROR};
  const auth=publicAuthClient();
  const result=await auth.auth.signInWithPassword({email,password:data.password});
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
  if(status.session!=='valid')return {ok:false as const,stage:'precheck',error:'Tu sesión expiró. Inicia sesión de nuevo.'};
  if(status.mfaRequired&&status.aal!=='aal2')return {ok:false as const,stage:'precheck',error:'Primero confirma tu verificación en dos pasos.'};
  if(!status.mustChangePassword)return {ok:false as const,stage:'precheck',error:'No hay un cambio inicial pendiente.'};
  const policy=await approvedPasswordPolicy();const check=checkPassword(data.password,policy);
  if(check!=='ok')return {ok:false as const,stage:'precheck',error:`La contraseña debe tener al menos ${policy.minimumLength} caracteres.`};
  const sid=typeof context.claims.session_id==='string'?context.claims.session_id:null;
  if(!sid)return {ok:false as const,stage:'session',error:'Tu sesión no es válida. Inicia sesión de nuevo.'};
  const db=await admin();
  const updated=await db.auth.admin.updateUserById(context.userId,{password:data.password});
  if(updated.error){
    const code=(updated.error as {code?:string}).code??'unknown';
    console.warn('[password-change] stage=auth_update outcome=error code=%s status=%s',code,updated.error.status??'');
    const weak=code==='weak_password';const same=code==='same_password';
    return {ok:false as const,stage:'auth',error:weak?'Esa contraseña aparece en filtraciones conocidas o es débil. Elige otra distinta (mínimo 12 caracteres).':same?'La nueva contraseña debe ser distinta de la actual.':'No se pudo cambiar la contraseña. Tu contraseña actual no cambió; inténtalo de nuevo.'};
  }
  const done=await db.rpc('finalize_initial_password_change',{_user_id:context.userId,_session_id:sid});
  if(done.error){
    console.error('[password-change] stage=finalize outcome=error code=%s',done.error.code??'unknown');
    return {ok:false as const,stage:'finalize',error:'Tu contraseña SÍ se cambió, pero no se pudo registrar el paso. Inicia sesión con la NUEVA contraseña y repite este paso.'};
  }
  console.info('[password-change] stage=finalize outcome=%s',done.data);
  return {ok:true as const};
});

const roleEnum=z.enum(['ti','rrhh','jefe','direccion','empleado']);
const accountEntrySchema=z.object({
  email:z.string().trim().email().max(320),
  role:roleEnum,
  employeeCode:z.string().trim().max(20).nullable(),
  displayName:z.string().trim().min(1).max(160),
}).superRefine((entry,ctx)=>{
  if(['empleado','jefe'].includes(entry.role)&&!entry.employeeCode)ctx.addIssue({code:'custom',message:'La ficha es obligatoria para Empleado y Jefatura.'});
  if(['ti','rrhh','direccion'].includes(entry.role)&&entry.employeeCode)ctx.addIssue({code:'custom',message:'Este rol no debe vincularse a una ficha.'});
});
type AccountEntry=z.infer<typeof accountEntrySchema>;

async function tiGate(context:{userId:string;supabase:SupabaseClient<Database>}){
  const status=securityStatusSchema.parse((await context.supabase.rpc('security_status')).data);
  const role=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'ti'});
  // Explicit step-up: account and revocation operations always require AAL2, whatever the login MFA policy says.
  return status.ready&&status.aal==='aal2'&&!role.error&&role.data===true;
}

/** TI-only provisioning. Academic and enterprise gates remain separate. */
export const provisionAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>accountEntrySchema.parse(d)).handler(async({data,context})=>{
  const {admin,approvedPasswordPolicy,temporaryPassword,accessGate}=await import('./security.server');
  const db=await admin();
  const deny=async(reason:string)=>{await db.rpc('record_audit',{_actor:context.userId,_action:'identity.provision',_resource:'profiles',_resource_id:null as unknown as string,_outcome:'denied'});return {ok:false as const,error:reason};};
  if(!await tiGate(context))return deny('Tu cuenta no puede crear cuentas.');
  if(data.role==='ti')return deny('La cuenta TI única se crea mediante el bootstrap autorizado.');
  const mode=await accessGate(db);
  if(mode==='blocked')return deny('No hay una excepción académica activa ni evidencia empresarial aprobada.');
  if(mode==='academic'&&!data.email.toLowerCase().endsWith('@alfarh.invalid'))return deny('En el entorno académico solo se admiten identidades @alfarh.invalid.');
  const policy=await approvedPasswordPolicy();
  let employeeId:string|null=null;
  if(data.employeeCode){const e=await db.from('employees').select('id,status,synthetic').eq('code',data.employeeCode).single();if(e.error||e.data.status!=='activo'||(mode==='academic'&&!e.data.synthetic))return {ok:false as const,error:'Empleado activo sintético no encontrado.'};employeeId=e.data.id;}
  const password=temporaryPassword(policy.minimumLength);
  const created=await db.auth.admin.createUser({email:data.email.toLowerCase(),password,email_confirm:true});
  if(created.error||!created.data.user)return {ok:false as const,error:accountCreationError(created.error?.code)};
  const linked=await db.rpc('provision_identity',{_user_id:created.data.user.id,_role:data.role,_employee_id:employeeId as unknown as string,_display_name:data.displayName});
  if(linked.error){console.warn('[identity.provision] stage=link code=%s',linked.error.code);const reverted=await db.auth.admin.deleteUser(created.data.user.id);return {ok:false as const,error:reverted.error?'No se pudo vincular la cuenta ni confirmar su eliminación. Revisa Usuarios antes de reintentar.':'No se pudo vincular la cuenta; se confirmó la eliminación de la nueva identidad.'};}
  await db.rpc('record_audit',{_actor:context.userId,_action:'identity.provision',_resource:'profiles',_resource_id:created.data.user.id,_outcome:'changed'});
  if(data.role==='jefe')await context.supabase.rpc('ti_manage_account',{_action:'assignment_sync',_d:{userId:created.data.user.id}});
  return {ok:true as const,temporaryPassword:password};
});

/** Links only the manually created, exact TI identity. No password is read or changed; MFA follows immediately. */
export const completeManualTiBootstrap=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const status=securityStatusSchema.parse((await context.supabase.rpc('security_status')).data);
  if(status.session!=='valid'||!status.bootstrapEligible)return {ok:false as const,error:'Este bootstrap no está disponible para la cuenta.'};
  const {admin}=await import('./security.server');
  const db=await admin();
  const linked=await db.rpc('academic_bootstrap_ti',{_user_id:context.userId});
  if(linked.error)return {ok:false as const,error:'No se pudo vincular la identidad TI autorizada.'};
  return {ok:true as const};
});

export const academicAccountManifest=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  if(!await tiGate(context))return {ok:false as const,error:'Se requiere TI con MFA y cambio inicial completados.'};
  const {admin,accessGate,buildAcademicAccountManifest}=await import('./security.server');
  const db=await admin();
  if(await accessGate(db)!=='academic')return {ok:false as const,error:'El manifiesto académico requiere una excepción activa y datos exclusivamente sintéticos.'};
  const manifest=await buildAcademicAccountManifest(db);
  return {ok:true as const,...manifest};
});

/** Creates at most 25 accounts per call. Existing matching accounts are skipped, never given a new password. */
export const provisionAccountsBatch=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({entries:z.array(accountEntrySchema).min(1).max(25)}).parse(d)).handler(async({data,context})=>{
  if(!await tiGate(context))return {ok:false as const,error:'Se requiere TI con MFA y cambio inicial completados.'};
  const {admin,approvedPasswordPolicy,temporaryPassword,accessGate}=await import('./security.server');
  const db=await admin();
  if(await accessGate(db)!=='academic')return {ok:false as const,error:'La excepción académica no está activa.'};
  if(data.entries.some(e=>e.role==='ti'||!e.email.toLowerCase().endsWith('@alfarh.invalid')))return {ok:false as const,error:'El lote solo admite cuentas no TI @alfarh.invalid.'};
  const emails=new Set<string>();const pairs=new Set<string>();
  for(const e of data.entries){const email=e.email.toLowerCase();const pair=`${e.role}:${e.employeeCode??'-'}`;if(emails.has(email)||pairs.has(pair))return {ok:false as const,error:'El lote contiene duplicados.'};emails.add(email);pairs.add(pair);}
  const codes=[...new Set(data.entries.map(e=>e.employeeCode).filter((x):x is string=>Boolean(x)))];
  const employees=codes.length?await db.from('employees').select('id,code,status,synthetic').in('code',codes):{data:[],error:null};
  if(employees.error)return {ok:false as const,error:'No se pudieron validar las fichas.'};
  const employeeMap=new Map((employees.data??[]).map(e=>[e.code,e]));
  for(const e of data.entries){if(e.employeeCode){const employee=employeeMap.get(e.employeeCode);if(!employee||employee.status!=='activo'||!employee.synthetic)return {ok:false as const,error:`Ficha activa sintética no encontrada: ${e.employeeCode}`};}}
  const existing=await db.auth.admin.listUsers({page:1,perPage:1000});
  if(existing.error)return {ok:false as const,error:'No se pudo reconciliar el lote.'};
  const skipped:string[]=[];const pending:AccountEntry[]=[];
  for(const e of data.entries){
    const user=existing.data.users.find(u=>u.email?.toLowerCase()===e.email.toLowerCase());
    if(!user){pending.push(e);continue;}
    const [profile,roles]=await Promise.all([db.from('profiles').select('employee_id').eq('id',user.id).single(),db.from('user_roles').select('role').eq('user_id',user.id)]);
    const expectedEmployee=e.employeeCode?employeeMap.get(e.employeeCode)?.id??null:null;
    if(profile.error||roles.error||profile.data.employee_id!==expectedEmployee||roles.data.length!==1||roles.data[0]?.role!==e.role)return {ok:false as const,error:`La identidad existente no coincide con el manifiesto: ${e.email}`};
    skipped.push(e.email.toLowerCase());
  }
  const policy=await approvedPasswordPolicy();
  const created:Array<{email:string;role:AccountEntry['role'];employeeCode:string|null;temporaryPassword:string}>=[];
  const createdIds:string[]=[];
  const revertNew=async()=>{const results=await Promise.all(createdIds.map(id=>db.auth.admin.deleteUser(id)));return results.every(result=>!result.error);};
  for(const e of pending){
    const password=temporaryPassword(policy.minimumLength);
    const user=await db.auth.admin.createUser({email:e.email.toLowerCase(),password,email_confirm:true});
    if(user.error||!user.data.user){const reverted=await revertNew();return {ok:false as const,error:accountCreationError(user.error?.code)+(reverted?' Se confirmó la reversión de las cuentas nuevas de este grupo.':' No se pudo confirmar toda la reversión; revisa Usuarios antes de reintentar.')};}
    createdIds.push(user.data.user.id);
    const employeeId=e.employeeCode?employeeMap.get(e.employeeCode)?.id??null:null;
    const linked=await db.rpc('provision_identity',{_user_id:user.data.user.id,_role:e.role,_employee_id:employeeId as unknown as string,_display_name:e.displayName});
    if(linked.error){console.warn('[identity.provision_batch] stage=link code=%s',linked.error.code);const reverted=await revertNew();return {ok:false as const,error:reverted?'No se pudo vincular el lote; se confirmó la eliminación de sus cuentas nuevas.':'No se pudo vincular el lote ni confirmar toda su reversión. Revisa Usuarios antes de reintentar.'};}
    await db.rpc('record_audit',{_actor:context.userId,_action:'identity.provision_batch',_resource:'profiles',_resource_id:user.data.user.id,_outcome:'changed'});
    if(e.role==='jefe')await context.supabase.rpc('ti_manage_account',{_action:'assignment_sync',_d:{userId:user.data.user.id}});
    created.push({email:e.email.toLowerCase(),role:e.role,employeeCode:e.employeeCode,temporaryPassword:password});
  }
  return {ok:true as const,created,skipped};
});

function accountCreationError(code:string|undefined){
  if(code==='email_address_invalid'||code==='email_address_not_authorized')return 'El sistema de cuentas no admite este dominio ficticio. No se creó la cuenta; no sustituyas el correo por una dirección ajena.';
  if(code==='email_exists'||code==='user_already_exists')return 'Ya existe una identidad con ese correo. Usa la conciliación del asistente.';
  return 'El sistema de cuentas rechazó el alta. Puede tratarse de un dominio ficticio no admitido; no se confirma la creación. Revisa Usuarios antes de reintentar.';
}

/** Immediate academic revocation: TI+AAL2 only. The RPC closes sessions and jobs without deleting data. */
export const revokeAcademicException=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({reason:z.string().trim().min(10).max(500)}).parse(d)).handler(async({data,context})=>{
  if(!await tiGate(context))return {ok:false as const,error:'Se requiere TI con MFA y cambio inicial completados.'};
  const {admin}=await import('./security.server');
  const db=await admin();
  const result=await db.rpc('security_revoke_academic',{_actor:context.userId,_reason:data.reason});
  if(result.error||result.data!==true)return {ok:false as const,error:'No se pudo revocar la excepción académica.'};
  return {ok:true as const};
});
