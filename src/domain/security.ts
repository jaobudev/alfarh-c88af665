import { z } from 'zod';
/** DEC-09 values live in business_decisions; these helpers only apply the approved policy shape. */
export const passwordPolicySchema=z.object({minimumLength:z.number().int().min(1).max(256),requiredCharacters:z.array(z.enum(['lower','upper','digit','symbol']))});
export type PasswordPolicy=z.infer<typeof passwordPolicySchema>;
export const MAX_PASSWORD_LENGTH=1024;
export function normalizeIdentifier(raw:string):string{return raw.normalize('NFKC').trim().toLowerCase();}
export function checkPassword(password:string,policy:PasswordPolicy):'ok'|'too_short'|'too_long'|'composition'{
  const length=[...password].length;
  if(length<policy.minimumLength)return 'too_short';
  if(length>MAX_PASSWORD_LENGTH)return 'too_long';
  const tests={lower:/[a-z]/,upper:/[A-Z]/,digit:/\d/,symbol:/[^A-Za-z0-9]/};
  return policy.requiredCharacters.every(k=>tests[k].test(password))?'ok':'composition';
}
export const securityStatusSchema=z.object({session:z.enum(['valid','none','unregistered','revoked','expired_absolute','expired_inactivity','policy']),aal:z.string(),mfaRequired:z.boolean(),mustChangePassword:z.boolean(),accessEnabled:z.boolean(),activationEvidence:z.string().nullable(),ready:z.boolean(),academicException:z.enum(['active','revoked','pending']).optional(),accessBasis:z.enum(['academic_exception','enterprise_evidence','none']).optional(),seg02Status:z.literal('open').optional(),bootstrapEligible:z.boolean().optional()});
export type SecurityStatus=z.infer<typeof securityStatusSchema>;
export type SecurityStep='signed_out'|'mfa'|'password'|'workspace';
/** Order is deliberate: MFA protects the initial password change (DEC-09.05/06). */
export function nextSecurityStep(s:SecurityStatus):SecurityStep{
  if(s.session!=='valid')return 'signed_out';
  if(s.mfaRequired&&s.aal!=='aal2')return 'mfa';
  if(s.mustChangePassword)return 'password';
  return 'workspace';
}
export const GENERIC_LOGIN_ERROR='No se pudo iniciar sesión. Revisa tus credenciales o espera unos minutos antes de intentarlo de nuevo.';
