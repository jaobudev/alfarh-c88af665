import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { pageInput } from '@/domain/identity';
export const loadWorkspace=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  const identity=await new CloudIdentityRepository(context.supabase).current();
  const [decisions,notifications]=await Promise.all([
    context.supabase.from('business_decisions').select('key,label,module,status,value').order('key'),
    context.supabase.from('notifications').select('id,event_code,created_at,read_at').order('created_at',{ascending:false}).limit(30),
  ]);
  if(decisions.error || notifications.error) throw new Error('No se pudo cargar tu espacio de trabajo.');
  return {identity,decisions:decisions.data,notifications:notifications.data};
});
export const listEmployees=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>pageInput.parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository,CloudEmployeeRepository}=await import('@/infrastructure/cloud-repositories.server');
  const {EmployeeReadService}=await import('@/application/employee-service');
  return new EmployeeReadService(new CloudIdentityRepository(context.supabase),new CloudEmployeeRepository(context.supabase)).list(data);
});
export const employeeDetail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository,CloudEmployeeRepository}=await import('@/infrastructure/cloud-repositories.server');
  const {EmployeeReadService}=await import('@/application/employee-service');
  return new EmployeeReadService(new CloudIdentityRepository(context.supabase),new CloudEmployeeRepository(context.supabase)).detail(data.id);
});
export const markNotification=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(context.supabase).current();
  const result=await context.supabase.rpc('read_notification',{_id:data.id});
  if(result.error) throw new Error('No se pudo actualizar la notificación.');
  return result.data;
});
