import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sessionSchema } from '@/domain/identity';
import { employeeSearchSchema,employeeCardSchema,writeResultSchema,importResultSchema,aggregatesSchema,catalogsSchema } from '@/domain/employee';
import type { SearchInput,EmployeeInput } from '@/domain/employee';
import type { ImportRow } from '@/domain/employee-import';
import type { IdentityRepository,EmployeeRepository } from '@/application/repositories';
export class CloudIdentityRepository implements IdentityRepository {
  constructor(private readonly client:SupabaseClient<Database>) {}
  async current() {
    const verified=await this.client.auth.getUser();
    if(verified.error || !verified.data.user) throw new Error('Sesión no válida. Vuelve a iniciar sesión.');
    // Server-side inactivity/absolute expiry: every use case touches the app session bound to the JWT session_id.
    const touch=await this.client.rpc('app_session_touch');
    if(touch.error || touch.data!=='valid') throw new Error('SESSION_INVALID');
    const {data,error}=await this.client.rpc('phase1_session');
    if(error) throw new Error('No se pudo consultar tu cuenta.');
    return sessionSchema.parse(data);
  }
}
/** Adapter over the audited M1 database functions; runs with the caller's JWT (never service role). */
export class CloudEmployeeRepository implements EmployeeRepository {
  constructor(private readonly client:SupabaseClient<Database>) {}
  private fail(what:string):never { throw new Error('No se pudo '+what+'.'); }
  async search(i:SearchInput){
    const {data,error}=await this.client.rpc('m1_search_employees',{_search:i.search,_site:i.site,_area:i.area,_status:i.status,_contract:i.contract,_page:i.page,_page_size:i.pageSize});
    if(error) this.fail('consultar las fichas'); return employeeSearchSchema.parse(data);
  }
  async detail(id:string){ const {data,error}=await this.client.rpc('employee_card',{_id:id}); if(error) this.fail('consultar la ficha'); return employeeCardSchema.parse(data); }
  async save(id:string|null,input:EmployeeInput){
    const {data,error}=await this.client.rpc('m1_upsert_employee',{_id:id as string,_d:input});
    if(error) this.fail('guardar la ficha'); return writeResultSchema.parse(data);
  }
  async retire(id:string,terminationDate:string|null){
    const {data,error}=await this.client.rpc('m1_retire_employee',{_id:id,_termination:terminationDate as string});
    if(error) this.fail('dar de baja la ficha'); return writeResultSchema.parse(data);
  }
  async importBatch(key:string,rows:ImportRow[],commit:boolean){
    const {data,error}=await this.client.rpc('m1_import_batch',{_idempotency_key:key,_rows:rows,_commit:commit});
    if(error) this.fail('procesar el lote'); return importResultSchema.parse(data);
  }
  async aggregates(){ const {data,error}=await this.client.rpc('m1_aggregates'); if(error) this.fail('consultar los totales'); return aggregatesSchema.parse(data); }
  async catalogs(){ const {data,error}=await this.client.rpc('m1_catalogs'); if(error) this.fail('consultar los catálogos'); return catalogsSchema.parse(data); }
}
