import type { AccountSession, EmployeePage, PageInput, EmployeeDetail } from '@/domain/identity';
export interface IdentityRepository { current():Promise<AccountSession>; }
export interface EmployeeRepository { page(input:PageInput):Promise<EmployeePage>; detail(id:string):Promise<EmployeeDetail>; }
