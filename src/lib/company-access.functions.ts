import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {companyRole,permissionEntry,permissionChange,homeLayout} from '@/domain/company-access';
const result=z.object({ok:z.boolean(),error:z.string().optional()});
export const readPermissionMatrix=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {moduleService}=await import('./modules.server');const r=await (await moduleService(context.supabase)).run('beta_permission_matrix',{});if(!r.ok)throw new Error(r.error??'No autorizado.');return z.array(permissionEntry).parse(r['items']);
});
export const changePermission=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>permissionChange.parse(d)).handler(async({context,data})=>{
 const {moduleService}=await import('./modules.server');return result.parse(await (await moduleService(context.supabase)).run('beta_permission_set',{_role:data.role,_permission:data.permissionId,_enabled:data.enabled,_expected:data.expected,_reason:data.reason}));
});
export const readHomeLayout=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({role:companyRole.nullable()}).parse(d)).handler(async({context,data})=>{
 const {moduleService}=await import('./modules.server');const r=await (await moduleService(context.supabase)).run('beta_home_layout',{_role:data.role});if(!r.ok)throw new Error(r.error??'No se pudo consultar el inicio.');return homeLayout.parse(r['layout']);
});
export const saveHomeLayout=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>homeLayout.parse(d)).handler(async({context,data})=>{
 const {moduleService}=await import('./modules.server');return result.parse(await (await moduleService(context.supabase)).run('beta_home_save',{_d:data}));
});
