import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { searchInputSchema,employeeInputSchema } from '@/domain/employee';

async function services(client:SupabaseClient<Database>){
  const {CloudIdentityRepository,CloudEmployeeRepository}=await import('@/infrastructure/cloud-repositories.server');
  const {EmployeeReadService,EmployeeWriteService}=await import('@/application/employee-service');
  const ids=new CloudIdentityRepository(client),repo=new CloudEmployeeRepository(client);
  return {read:new EmployeeReadService(ids,repo),write:new EmployeeWriteService(ids,repo)};
}
const importRow=z.record(z.string(),z.string().max(160).nullable());
export const searchEmployees=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>searchInputSchema.parse(d))
  .handler(async({data,context})=>(await services(context.supabase)).read.search(data));
export const employeeDetail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid()}).parse(d))
  .handler(async({data,context})=>(await services(context.supabase)).read.detail(data.id));
export const employeeAggregates=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>(await services(context.supabase)).read.aggregates());
export const employeeCatalogs=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>(await services(context.supabase)).read.catalogs());
export const saveEmployee=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({id:z.string().uuid().nullable(),employee:employeeInputSchema}).parse(d))
  .handler(async({data,context})=>(await services(context.supabase)).write.save(data.id,data.employee));
export const retireEmployee=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({id:z.string().uuid(),terminationDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()}).parse(d))
  .handler(async({data,context})=>(await services(context.supabase)).write.retire(data.id,data.terminationDate));
export const importEmployees=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({idempotencyKey:z.string().regex(/^[A-Za-z0-9_-]{8,80}$/),rows:z.array(importRow).min(1).max(100),commit:z.boolean()}).parse(d))
  .handler(async({data,context})=>(await services(context.supabase)).write.importBatch(data.idempotencyKey,data.rows,data.commit));
