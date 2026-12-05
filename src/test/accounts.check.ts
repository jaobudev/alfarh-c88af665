import { strict as assert } from 'node:assert';
import { accountChange,canManageOtherAccount } from '../domain/accounts';

// Focused checks of the account-management rules; no Auth, database or credential operations.
assert.equal(canManageOtherAccount('actor',{id:'actor',role:'empleado'}),false,'An account cannot manage itself');
assert.equal(canManageOtherAccount('actor',{id:'other',role:'ti'}),false,'The initial TI account is protected');
assert.equal(canManageOtherAccount('actor',{id:'other',role:'empleado'}),true,'Other non-TI accounts can be managed');
const target='10000000-0000-4000-8000-000000000001';
assert.equal(accountChange.safeParse({action:'edit',userId:target,name:'QA',role:'ti',employeeId:null}).success,false,'TI cannot be assigned through editing');
assert.equal(accountChange.safeParse({action:'edit',userId:target,name:'QA',role:'empleado',employeeId:null}).success,false,'Employee requires a record link');
assert.equal(accountChange.safeParse({action:'edit',userId:target,name:'QA',role:'rrhh',employeeId:target}).success,false,'HR cannot be linked to an employee record');
console.info('6 comprobaciones focalizadas de identidad correctas; sin operaciones de cuentas.');