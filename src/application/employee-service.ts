import { searchInputSchema,employeeInputSchema,EmployeePolicy,EmployeeDraft } from '@/domain/employee';
import type { EmployeeInput } from '@/domain/employee';
import type { ImportRow } from '@/domain/employee-import';
import type { EmployeeRepository, IdentityRepository } from './repositories';
/** M1 read use cases. Every call reaches the audited database function, which decides scope;
 * the service never returns cached or demo rows. */
export class EmployeeReadService {
  constructor(private readonly identities:IdentityRepository,private readonly employees:EmployeeRepository) {}
  async search(input:unknown) {
    const validated=searchInputSchema.parse(input);
    const identity=await this.identities.current();
    const result=await this.employees.search(validated);
    if (!new EmployeePolicy(identity).canSearch()) return {denied:true,total:0,rows:[]};
    return result;
  }
  async detail(id:string) { await this.identities.current(); return this.employees.detail(id); }
  async aggregates() { await this.identities.current(); return this.employees.aggregates(); }
  async catalogs() { await this.identities.current(); return this.employees.catalogs(); }
}
/** M1 write use cases (RRHH only; enforced again in the database). */
export class EmployeeWriteService {
  constructor(private readonly identities:IdentityRepository,private readonly employees:EmployeeRepository) {}
  async save(id:string|null,input:EmployeeInput) {
    const data=employeeInputSchema.parse(input); await this.identities.current();
    const draft=new EmployeeDraft(data); if(!draft.isValid()) return {ok:false,error:draft.errors()[0]};
    return this.employees.save(id,data);
  }
  async retire(id:string,terminationDate:string|null) { await this.identities.current(); return this.employees.retire(id,terminationDate); }
  async importBatch(key:string,rows:ImportRow[],commit:boolean) { await this.identities.current(); return this.employees.importBatch(key,rows,commit); }
}
