import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sessionSchema,employeePageSchema,employeeDetailSchema } from '@/domain/identity';
import type { PageInput } from '@/domain/identity';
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
export class CloudEmployeeRepository implements EmployeeRepository {
  constructor(private readonly client:SupabaseClient<Database>) {}
  async page(input:PageInput) {
    const {data,error}=await this.client.rpc('list_employee_cards',{_search:input.search,_page:input.page,_page_size:input.pageSize});
    if(error) throw new Error('No se pudieron consultar las fichas.');
    return employeePageSchema.parse(data);
  }
  async detail(id:string) {
    const {data,error}=await this.client.rpc('employee_card',{_id:id});
    if(error) throw new Error('No se pudo consultar la ficha.');
    return employeeDetailSchema.parse(data);
  }
}
