import { describe,it,expect } from 'vitest';
import { employeeInputSchema,EmployeeDraft,EmployeePolicy,CONTRACT_TYPES,IDENTIFICATION_TYPES,searchInputSchema } from '@/domain/employee';
import { parseEmployeeCsv } from '@/domain/employee-import';
import { EmployeeWriteService } from '@/application/employee-service';
import type { EmployeeRepository } from '@/application/repositories';
import type { AccountSession } from '@/domain/identity';
import { VALID,EMPTY_FILTERS } from './m1-fixtures';
const who=(role:AccountSession['roles'][number],enabled=true):AccountSession=>({id:'00000000-0000-4000-8000-000000000001',displayName:'QA',employeeId:null,enabled,mustChangePassword:false,roles:[role]});

describe('DEC-01 approved values',()=>{
  it('DEC-01.02 lists exactly the five approved contract types',()=>expect([...CONTRACT_TYPES]).toEqual(['INDEFINIDO','FIJO','OBRA_LABOR','APRENDIZAJE','PRESTACION_SERVICIOS']));
  it('DEC-01.03 lists exactly CC, CE and passport',()=>expect([...IDENTIFICATION_TYPES]).toEqual(['CC','CE','PA']));
  it('accepts a complete record',()=>expect(employeeInputSchema.safeParse(VALID).success).toBe(true));
  for(const f of ['code','documentType','documentNumber','givenNames','familyNames','siteCode','areaCode','positionCode','contractType','hireDate','status'] as const)
    it(`DEC-01.01 requires ${f}`,()=>expect(employeeInputSchema.safeParse({...VALID,[f]:''}).success).toBe(false));
  it('rejects a non-approved identification type',()=>expect(employeeInputSchema.safeParse({...VALID,documentType:'TI'}).success).toBe(false));
  it('rejects the synthetic contract for real records',()=>expect(employeeInputSchema.safeParse({...VALID,contractType:'TEST'}).success).toBe(false));
  it('DEC-01.05 retired requires termination date',()=>expect(new EmployeeDraft({...VALID,status:'retirado',terminationDate:null},'2026-12-04').errors()).toContain('terminationRequired'));
  it('DEC-01.04 rejects self manager',()=>expect(new EmployeeDraft({...VALID,managerCode:VALID.code},'2026-12-04').errors()).toContain('managerSelf'));
  it('DEC-01.04 manager code is part of the record',()=>expect(employeeInputSchema.safeParse({...VALID,managerCode:'J-1'}).success).toBe(true));
});
describe('date consistency',()=>{
  const today='2026-12-04';
  it('rejects future hire date',()=>expect(new EmployeeDraft({...VALID,hireDate:'2027-01-01'},today).isValid()).toBe(false));
  it('rejects termination before hire',()=>expect(new EmployeeDraft({...VALID,status:'retirado',terminationDate:'2023-01-01'},today).isValid()).toBe(false));
  it('rejects active with termination date',()=>expect(new EmployeeDraft({...VALID,terminationDate:'2025-01-01'},today).isValid()).toBe(false));
  it('accepts coherent retirement',()=>expect(new EmployeeDraft({...VALID,status:'retirado',terminationDate:'2025-01-01'},today).isValid()).toBe(true));
});
describe('M1 role policy',()=>{
  it('only enabled RRHH writes',()=>{expect(new EmployeePolicy(who('rrhh')).canWrite()).toBe(true);for(const r of ['ti','jefe','empleado','direccion'] as const)expect(new EmployeePolicy(who(r)).canWrite()).toBe(false);});
  it('TI cannot search employment data',()=>expect(new EmployeePolicy(who('ti')).canSearch()).toBe(false));
  it('Dirección sees aggregates, not individual search',()=>{const p=new EmployeePolicy(who('direccion'));expect(p.canSeeAggregates()).toBe(true);expect(p.canSearch()).toBe(false);});
  it('pending activation denies RRHH writes',()=>expect(new EmployeePolicy(who('rrhh',false)).canWrite()).toBe(false));
  it('pagination is bounded',()=>expect(searchInputSchema.safeParse({...EMPTY_FILTERS,pageSize:500}).success).toBe(false));
});
describe('write service',()=>{
  it('does not call the repository for incoherent dates',async()=>{
    let called=false; const repo={save:async()=>{called=true;return {ok:true};}} as unknown as EmployeeRepository;
    const r=await new EmployeeWriteService({current:async()=>who('rrhh')},repo).save(null,{...VALID,hireDate:'2999-01-01'});
    expect(r).toEqual({ok:false,error:'dates'});expect(called).toBe(false);
  });
});
describe('flexible CSV import',()=>{
  it('accepts Spanish headers in any order with semicolons',()=>{const r=parseEmployeeCsv('Apellidos;Nombres;Código;Tipo documento;Documento;Sede;Área;Cargo;Contrato;Fecha ingreso;Estado\nRuiz;Ana;E-1;cc;123456;BOG;ADM;ADM-1;indefinido;2024-01-01;Activo');
    expect(r.ok&&r.rows[0]).toMatchObject({managerCode:'',code:'E-1',givenNames:'Ana',familyNames:'Ruiz',documentType:'CC',contractType:'INDEFINIDO',status:'activo',terminationDate:null});});
  it('reads the manager column alias',()=>{const r=parseEmployeeCsv('code,documentType,documentNumber,givenNames,familyNames,siteCode,areaCode,positionCode,contractType,hireDate,status,Jefe inmediato\nE,CC,123456,A,B,BOG,ADM,ADM-1,FIJO,2024-01-01,activo,J-9');expect(r.ok&&r.rows[0]?.['managerCode']).toBe('J-9');});
  it('reports missing columns',()=>{const r=parseEmployeeCsv('code,givenNames\nE,A');expect(!r.ok&&r.error).toContain('documentType');});
  it('accepts 10 rows',()=>{const h='code,documentType,documentNumber,givenNames,familyNames,siteCode,areaCode,positionCode,contractType,hireDate,status';const r=parseEmployeeCsv([h,...Array.from({length:10},(_,i)=>`E${i},CC,9${i}000,A,B,BOG,ADM,ADM-1,FIJO,2024-01-01,activo`)].join('\n'));expect(r.ok&&r.rows.length).toBe(10);});
});
