import {describe,it,expect} from 'vitest';
import {AccountImportService} from './account-import-service';
import type {AccountImportRow,AccountImportOutcome} from '@/domain/account-import';
describe('AccountImportService',()=>{it('continúa errores confirmados y detiene ante resultado incierto',async()=>{
 const rows:AccountImportRow[]=Array.from({length:4},(_,i)=>({row:i+1,identifier:i+'@alfarh.invalid',entry:{email:i+'@alfarh.invalid',role:'empleado',employeeCode:'ALFA-'+i,displayName:'Nombre'}}));
 let calls=0;let final:AccountImportOutcome[]=[];
 const s=new AccountImportService({process:async()=>{calls++;if(calls===3)throw new Error('red');return {status:calls===1?'error':'omitido',detail:'resultado'};}});
 await s.run(rows,false,(outcomes)=>{final=outcomes;});
 expect(calls).toBe(3);expect(final.map(x=>x.status)).toEqual(['error','omitido','no_procesado','no_procesado']);
});});
