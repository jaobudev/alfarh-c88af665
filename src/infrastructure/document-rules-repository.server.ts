import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { DocumentRulesRepository } from '@/application/document-rules-service';
import { rulesViewSchema,requirementViewSchema,type RuleInput,type ExceptionInput } from '@/domain/document-rules';
import { z } from 'zod';
const result=z.object({ok:z.boolean(),error:z.string().optional()});
export class CloudDocumentRulesRepository implements DocumentRulesRepository {
  constructor(private readonly client:SupabaseClient<Database>){}
  private async call(name:'document_rules_admin'|'document_requirements_view'|'document_rule_save'|'document_exception_save',args:Record<string,unknown>){
    const {data,error}=await (this.client.rpc as unknown as (n:string,a:Record<string,unknown>)=>Promise<{data:unknown;error:{code?:string}|null}>)(name,args);
    if(error){console.error('[document-rules] operation=%s code=%s',name,error.code);throw new Error('No se pudo completar la operación documental. Revisa tu sesión e inténtalo nuevamente.');}
    const outcome=result.parse(data);if(!outcome.ok)throw new Error(outcome.error??'La operación no está autorizada.');return data;
  }
  async rules(){return rulesViewSchema.parse(await this.call('document_rules_admin',{}));}
  async requirements(employeeId:string,cutoff:string|null){return requirementViewSchema.parse(await this.call('document_requirements_view',{_employee:employeeId,_cutoff:cutoff??new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}));}
  async saveRule(input:RuleInput){const r=result.parse(await this.call('document_rule_save',{_d:input}));return r.error?{ok:r.ok,error:r.error}:{ok:r.ok};}
  async saveException(input:ExceptionInput){const {employeeId,...data}=input;const r=result.parse(await this.call('document_exception_save',{_employee:employeeId,_d:data}));return r.error?{ok:r.ok,error:r.error}:{ok:r.ok};}
}