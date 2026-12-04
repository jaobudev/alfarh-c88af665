import type { AccountSession } from '@/domain/identity';
import type { EmployeeSearch,SearchInput,EmployeeCard,EmployeeInput,WriteResult,ImportResult,Aggregates,Catalogs } from '@/domain/employee';
import type { ImportRow } from '@/domain/employee-import';
export interface IdentityRepository { current():Promise<AccountSession>; }
export interface EmployeeRepository {
  search(input:SearchInput):Promise<EmployeeSearch>;
  detail(id:string):Promise<EmployeeCard>;
  save(id:string|null,input:EmployeeInput):Promise<WriteResult>;
  retire(id:string,terminationDate:string|null):Promise<WriteResult>;
  importBatch(key:string,rows:ImportRow[],commit:boolean):Promise<ImportResult>;
  aggregates():Promise<Aggregates>;
  catalogs():Promise<Catalogs>;
}
