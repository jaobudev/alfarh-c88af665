import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { CompensationRepository } from '@/application/compensation-service';
import { compensationPage,type CompensationInput } from '@/domain/compensation';
import { z } from 'zod';
export class CloudCompensationRepository implements CompensationRepository {
  constructor(private readonly client:SupabaseClient<Database>){}
  async read(employeeId:string,cutoff:string){const r=await this.client.rpc('compensation_read',{_employee:employeeId,_cutoff:cutoff});if(r.error)throw new Error('No se pudo consultar la remuneración.');return compensationPage.parse(r.data);}
  async save(input:CompensationInput){const r=await this.client.rpc('compensation_save',{_employee:input.employeeId,_amount:input.amount,_from:input.from,_to:input.to as string});if(r.error)throw new Error('No se pudo guardar la remuneración.');return z.object({ok:z.boolean(),error:z.string().optional()}).parse(r.data);}
}