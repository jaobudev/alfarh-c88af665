import { describe,it,expect } from 'vitest';
import { checkPassword,normalizeIdentifier,nextSecurityStep,type SecurityStatus } from '@/domain/security';
import { parseEmployeeCsv,IMPORT_COLUMNS } from '@/domain/employee-import';
const policy={minimumLength:12,requiredCharacters:[] as never[]};
const base:SecurityStatus={session:'valid',aal:'aal1',mfaRequired:false,mustChangePassword:false,accessEnabled:true,activationEvidence:'pending',ready:false};
describe('DEC-09 password policy',()=>{
  it('rejects 11 characters',()=>expect(checkPassword('a'.repeat(11),policy)).toBe('too_short'));
  it('accepts 12 characters without composition rules',()=>expect(checkPassword('a'.repeat(12),policy)).toBe('ok'));
});
describe('identifier normalization',()=>{it('trims and lowercases',()=>expect(normalizeIdentifier('  QA@AlfaRH.Invalid ')).toBe('qa@alfarh.invalid'));});
describe('security gate order',()=>{
  it('expired session signs out',()=>expect(nextSecurityStep({...base,session:'expired_inactivity'})).toBe('signed_out'));
  it('MFA before initial password change',()=>expect(nextSecurityStep({...base,mfaRequired:true,mustChangePassword:true})).toBe('mfa'));
  it('password change after AAL2',()=>expect(nextSecurityStep({...base,mfaRequired:true,aal:'aal2',mustChangePassword:true})).toBe('password'));
  it('employee without MFA requirement goes to password change',()=>expect(nextSecurityStep({...base,mustChangePassword:true})).toBe('password'));
});
describe('M1 CSV import parsing',()=>{
  const header=IMPORT_COLUMNS.join(',');
  it('accepts 100 rows',()=>{const r=parseEmployeeCsv([header,...Array.from({length:100},(_,i)=>`E${i},CC,100${i},N,A ${i},BOG,ADM,ADM-1,INDEFINIDO,2024-01-01,activo,`)].join('\n'));expect(r.ok&&r.rows.length).toBe(100);});
  it('rejects 101 rows',()=>{const r=parseEmployeeCsv([header,...Array.from({length:101},()=>'a,b,c,d,e,f,g,h,i,j,k,')].join('\n'));expect(r.ok).toBe(false);});
  it('rejects wrong header',()=>expect(parseEmployeeCsv('x,y\n1,2').ok).toBe(false));
});
