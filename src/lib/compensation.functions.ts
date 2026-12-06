import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { compensationInput } from '@/domain/compensation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
async function service(client:SupabaseClient<Database>){const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(client).current();const {CloudCompensationRepository}=await import('@/infrastructure/compensation-repository.server');const {CompensationService}=await import('@/application/compensation-service');return new CompensationService(new CloudCompensationRepository(client));}
export const readCompensation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({employeeId:z.string().uuid(),cutoff:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).parse(v)).handler(async({data,context})=>(await service(context.supabase)).read(data.employeeId,data.cutoff));
export const saveCompensation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>compensationInput.parse(v)).handler(async({data,context})=>(await service(context.supabase)).save(data));