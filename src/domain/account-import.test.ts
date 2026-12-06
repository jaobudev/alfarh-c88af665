import {describe,it,expect} from 'vitest';
import {AccountImportParser} from './account-import';
describe('AccountImportParser',()=>{
  const parser=new AccountImportParser();
  it('preserva nombres con coma y comillas',()=>{const r=parser.parse('email,role,employeeCode,displayName\r\nrrhh@alfarh.invalid,rrhh,,"Ana, ""Rosa"""','csv');expect(r[0]?.entry?.displayName).toBe('Ana, "Rosa"');});
  it('rechaza todas las filas con identificador duplicado',()=>{const r=parser.parse('email,role,employeeCode,displayName\na@alfarh.invalid,empleado,ALFA-01,A\nA@alfarh.invalid,empleado,ALFA-02,B','csv');expect(r.every(x=>!x.entry)).toBe(true);});
  it('rechaza TI y vínculos incompatibles',()=>{const r=parser.parse(JSON.stringify([{email:'ti@alfarh.invalid',role:'ti',employeeCode:null,displayName:'TI'},{email:'a@alfarh.invalid',role:'empleado',employeeCode:null,displayName:'A'}]),'json');expect(r.every(x=>x.error)).toBe(true);});
  it('neutraliza fórmulas en el informe',()=>{expect(AccountImportParser.outcomeCsv([{row:2,identifier:'=1+1',status:'error',detail:'@SUM(1)'}])).toContain("'=1+1");});
});
