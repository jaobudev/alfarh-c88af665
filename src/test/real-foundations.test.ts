import { describe,it,expect } from 'vitest';
import { AccessPolicy,pageInput } from '@/domain/identity';
import type { AccountSession } from '@/domain/identity';
import { EmployeeReadService } from '@/application/employee-service';
import type { EmployeeRepository } from '@/application/repositories';
import { EMPTY_FILTERS } from './m1-fixtures';
const identity=(role:AccountSession['roles'][number],enabled=true):AccountSession=>({id:'00000000-0000-4000-8000-000000000001',displayName:'Prueba',employeeId:null,enabled,mustChangePassword:false,roles:[role]});
describe('AlfaRH real access policy',()=>{
 it('TI cannot read employment data',()=>expect(new AccessPolicy(identity('ti')).canReadEmployees()).toBe(false));
 it('Direction cannot read individual employment data',()=>expect(new AccessPolicy(identity('direccion')).canReadEmployees()).toBe(false));
 it('Pending activation denies HR data',()=>expect(new AccessPolicy(identity('rrhh',false)).canReadEmployees()).toBe(false));
 it('Enabled HR can request authorized employee reads',()=>expect(new AccessPolicy(identity('rrhh')).canReadEmployees()).toBe(true));
 it('Enabled employee can request own-record reads',()=>expect(new AccessPolicy(identity('empleado')).canReadEmployees()).toBe(true));
 it('Enabled manager can request assignment-scoped reads',()=>expect(new AccessPolicy(identity('jefe')).canReadEmployees()).toBe(true));
 it('Denied service never returns repository rows',async()=>{
   const repo={search:async()=>({denied:false,total:200,rows:[]}),detail:async()=>({denied:true})} as unknown as EmployeeRepository;
   const service=new EmployeeReadService({current:async()=>identity('ti')},repo);
   expect(await service.search(EMPTY_FILTERS)).toEqual({denied:true,total:0,rows:[]});
 });
 it('Pagination accepts 10 rows',()=>expect(pageInput.parse({search:'',page:1,pageSize:10}).pageSize).toBe(10));
 it('Pagination accepts 100 rows',()=>expect(pageInput.parse({search:'',page:1,pageSize:100}).pageSize).toBe(100));
 it('Rejects unbounded pages',()=>expect(()=>pageInput.parse({search:'',page:1,pageSize:1000})).toThrow());
});
