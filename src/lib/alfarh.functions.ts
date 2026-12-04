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

const employeeInput=z.object({code:z.string().trim().min(1).max(20),documentType:z.string().trim().max(5),documentNumber:z.string().trim().max(20),displayName:z.string().trim().min(1).max(160),siteCode:z.string().trim().max(20),areaCode:z.string().trim().max(20),positionCode:z.string().trim().max(20),hireDate:z.string().max(10),terminationDate:z.string().max(10).nullable()});
export const saveEmployee=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid().nullable(),employee:employeeInput}).parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(context.supabase).current();
  const result=await context.supabase.rpc('m1_upsert_employee',{_id:data.id as unknown as string,_d:data.employee});
  if(result.error) throw new Error('No se pudo guardar la ficha.');
  return z.object({ok:z.boolean(),id:z.string().optional(),error:z.string().optional()}).parse(result.data);
});
export const importEmployees=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({idempotencyKey:z.string().regex(/^[A-Za-z0-9_-]{8,80}$/),rows:z.array(z.record(z.string(),z.string().max(160).nullable())).min(1).max(100)}).parse(input)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(context.supabase).current();
  const result=await context.supabase.rpc('m1_import_batch',{_idempotency_key:data.idempotencyKey,_rows:data.rows});
  if(result.error) throw new Error('No se pudo procesar el lote.');
  return z.object({ok:z.boolean(),error:z.string().optional(),replayed:z.boolean().optional(),accepted:z.number().optional(),rejected:z.number().optional(),rows:z.array(z.object({row:z.number(),ok:z.boolean(),error:z.string().nullable()})).optional()}).parse(result.data);
});
