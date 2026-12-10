import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { accountPage,accountFilters,accountChange,canManageOtherAccount } from '@/domain/accounts';
import { securityStatusSchema } from '@/domain/security';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

async function authorize(context:{userId:string;supabase:SupabaseClient<Database>}){
  const touch=await context.supabase.rpc('app_session_touch');
  const status=await context.supabase.rpc('security_status');
  const role=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'ti'});
  if(touch.error||touch.data!=='valid'||status.error||!securityStatusSchema.parse(status.data).ready||securityStatusSchema.parse(status.data).aal!=='aal2'||role.error||role.data!==true)throw new Error('Se requiere una sesión TI con verificación en dos pasos y cambio inicial completados.');
}
export const listAccounts=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>accountFilters.parse(d)).handler(async({data,context})=>{
  await authorize(context);
  const r=await context.supabase.rpc('ti_users',{_d:data});
  if(r.error){console.error('[users.list] code=%s',r.error.code);throw new Error('No se pudo consultar Usuarios. Reintenta; si persiste, revisa tu sesión.');}
  return accountPage.parse(r.data);
});
export const exportAccounts=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({filters:accountFilters,format:z.enum(['csv','json'])}).parse(d)).handler(async({data,context})=>{
  await authorize(context);const rows:Array<z.infer<typeof import('@/domain/accounts').accountRow>>=[];
  for(let page=1;page<=200;page++){
    const r=await context.supabase.rpc('ti_users',{_d:{...data.filters,page,pageSize:50}});if(r.error)throw new Error('No se pudo exportar el listado.');
    const parsed=accountPage.parse(r.data);rows.push(...parsed.items);if(page*50>=parsed.total)break;if(page===200)throw new Error('Acota los filtros a menos de 10.000 cuentas.');
  }
  const projected=rows.map(r=>({nombre:r.name,identificador:r.email,rol:r.role,estado:r.enabled?'habilitado':'deshabilitado',codigoEmpleado:r.employeeCode,nombreEmpleado:r.employeeName,mfaVerificado:r.mfaVerified,cambioInicialPendiente:r.mustChange}));
  if(data.format==='json')return {name:'alfarh-usuarios.json',base64:Buffer.from(JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),filters:data.filters,users:projected},null,2)).toString('base64')};
  const {buildExport}=await import('./modules.server');return {name:'alfarh-usuarios.csv',base64:await buildExport('csv',{'Generado':new Date().toISOString(),'Rol':data.filters.role,'Estado':data.filters.state},projected)};
});
export const employeeChoices=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({search:z.string().trim().max(160),page:z.number().int().min(1)}).parse(d)).handler(async({data,context})=>{
  await authorize(context);const r=await context.supabase.rpc('ti_employee_choices',{_search:data.search,_page:data.page});
  if(r.error)throw new Error('No se pudieron consultar las identidades de empleados.');
  return z.object({ok:z.literal(true),items:z.array(z.object({id:z.string(),code:z.string(),name:z.string()}))}).parse(r.data);
});
export const manageAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>accountChange.parse(d)).handler(async({data,context})=>{
  await authorize(context);
  const r=await context.supabase.rpc('ti_manage_account',{_action:data.action,_d:data});
  if(r.error)throw new Error('No se pudo registrar el cambio.');
  return z.object({ok:z.boolean(),error:z.string().optional()}).parse(r.data);
});
export const listAssignments=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({userId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  await authorize(context);const r=await context.supabase.rpc('ti_assignments',{_user:data.userId});
  if(r.error)throw new Error('No se pudieron consultar las asignaciones.');
  return z.object({ok:z.literal(true),items:z.array(z.object({employeeId:z.string(),code:z.string(),name:z.string(),startsOn:z.string().nullable(),endsOn:z.string().nullable(),source:z.string()}))}).parse(r.data);
});
/** Only Auth password operations use the privileged client, after caller and target authorization. */
export const resetOtherAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({userId:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  await authorize(context);
  if(!canManageOtherAccount(context.userId,{id:data.userId,role:null}))return {ok:false as const,error:'No puedes restablecer tu propia contraseña desde esta pantalla.'};
  const check=await context.supabase.rpc('ti_manage_account',{_action:'reset_check',_d:data});
  if(check.error)return {ok:false as const,error:'No se pudo verificar la cuenta. No se cambió la contraseña; reintenta con una sesión válida.'};
  const allowed=z.object({ok:z.boolean(),error:z.string().optional()}).safeParse(check.data);
  if(!allowed.success)return {ok:false as const,error:'No se pudo verificar la autorización. No se cambió la contraseña.'};
  if(!allowed.data.ok)return {ok:false as const,error:allowed.data.error??'La cuenta está protegida.'};
  const {admin,approvedPasswordPolicy,temporaryPassword}=await import('./security.server');
  const password=temporaryPassword((await approvedPasswordPolicy()).minimumLength);
  const db=await admin();const result=await db.auth.admin.updateUserById(data.userId,{password});
  if(result.error)return {ok:false as const,error:'El sistema de cuentas rechazó el cambio. La contraseña no se restableció.'};
  const done=await context.supabase.rpc('ti_manage_account',{_action:'reset_complete',_d:data});
  const complete=z.object({ok:z.boolean()}).safeParse(done.data);
  if(done.error||!complete.success||!complete.data.ok){
    // Fail closed after Auth changed: withhold the secret, revoke application access and report the partial outcome.
    await context.supabase.rpc('ti_manage_account',{_action:'enabled',_d:{userId:data.userId,enabled:false}});
    return {ok:false as const,error:'La contraseña cambió, pero el registro de seguridad falló. Se solicitó deshabilitar la cuenta; no se entregaron credenciales. Requiere conciliación administrativa.'};
  }
  return {ok:true as const,temporaryPassword:password};
});