import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { CompanyRepository } from '@/application/company-service';
import { companyProfileSchema,type CompanyProfile,type CompanyResult,type CompanyView,type CatalogKind,type CatalogInput,type CompanyRelation } from '@/domain/company';
import { z } from 'zod';

const result=z.object({ok:z.boolean(),error:z.string().optional(),revision:z.number().optional()});
export class CloudCompanyRepository implements CompanyRepository {
  constructor(private readonly client:SupabaseClient<Database>){}
  private async call(name:'company_settings_view'|'company_settings_save'|'company_catalog_save'|'company_relation_save',args:Record<string,unknown>){
    const {data,error}=await (this.client.rpc as unknown as (n:string,a:Record<string,unknown>)=>Promise<{data:unknown;error:{code?:string}|null}>)(name,args);
    if(error){console.error('[company] operation=%s code=%s',name,error.code);throw new Error('No se pudo guardar o consultar la configuración. Revisa tu sesión y vuelve a intentar.');}
    return data;
  }
  async read(){const data=await this.call('company_settings_view',{});const parsed=result.parse(data);if(!parsed.ok)throw new Error(parsed.error??'Configuración exclusiva de TI.');const view=data as CompanyView;companyProfileSchema.parse(view.settings);return view;}
  async save(profile:CompanyProfile):Promise<CompanyResult>{return result.parse(await this.call('company_settings_save',{_revision:profile.revision,_d:profile}));}
  async saveCatalog(kind:CatalogKind,input:CatalogInput){return result.parse(await this.call('company_catalog_save',{_kind:kind,_d:input}));}
  async saveRelation(input:CompanyRelation){return result.parse(await this.call('company_relation_save',{_kind:input.kind,_d:input}));}
}