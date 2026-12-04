import { pageInput, AccessPolicy } from '@/domain/identity';
import type { EmployeeRepository, IdentityRepository } from './repositories';
export class EmployeeReadService {
  constructor(private readonly identities:IdentityRepository,private readonly employees:EmployeeRepository) {}
  async list(input:unknown) {
    const validated=pageInput.parse(input);
    const identity=await this.identities.current();
    // Invoke the audited database use case even on denial; never return cached/demo rows.
    const result=await this.employees.page(validated);
    if (!new AccessPolicy(identity).canReadEmployees()) return {denied:true,total:0,rows:[]};
    return result;
  }
  async detail(id:string) { await this.identities.current(); return this.employees.detail(id); }
}
