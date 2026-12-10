import { z } from 'zod';
/** DEC-09.05: MFA obligation per role. The database is authoritative; this mirrors its rules for UI feedback and tests. */
export const mfaRoles=['ti','rrhh','jefe','direccion','empleado'] as const;
export type MfaRole=typeof mfaRoles[number];
export const MFA_ENTERPRISE_FLOOR:readonly MfaRole[]=['ti','rrhh','jefe','direccion'];
export const mfaRoleLabels:Record<MfaRole,string>={ti:'TI',rrhh:'RRHH',jefe:'Jefatura',direccion:'Dirección',empleado:'Empleado'};
const role=z.enum(mfaRoles);
export const mfaPolicyView=z.object({ok:z.literal(true),configured:z.array(role).nullable(),effective:z.array(role),valid:z.boolean(),revision:z.string(),flexible:z.boolean(),enterprise:z.boolean(),stepUp:z.boolean(),
  factors:z.record(z.string(),z.number()),accounts:z.record(z.string(),z.number()),
  history:z.array(z.object({recordedAt:z.string(),roles:z.array(z.string()).nullable(),reason:z.string().nullable()}))});
export type MfaPolicyView=z.infer<typeof mfaPolicyView>;
export const mfaPolicyChange=z.object({revision:z.string().min(1).max(64),roles:z.array(role).max(5),reason:z.string().trim().min(10).max(500)});
/** Effective roles: invalid/absent config closes to the floor; outside the academic exception the floor is always added. */
export function effectiveMfaRoles(configured:readonly string[]|null,flexible:boolean):MfaRole[]{
  if(!configured||configured.some(r=>!(mfaRoles as readonly string[]).includes(r))||new Set(configured).size!==configured.length)return [...MFA_ENTERPRISE_FLOOR].sort();
  const set=new Set(configured as MfaRole[]);if(!flexible)MFA_ENTERPRISE_FLOOR.forEach(r=>set.add(r));
  return [...set].sort();
}
export function checkMfaPolicyChange(current:readonly MfaRole[],next:readonly MfaRole[],flexible:boolean):'ok'|'floor'|'unchanged'{
  if(!flexible&&MFA_ENTERPRISE_FLOOR.some(r=>!next.includes(r)))return 'floor';
  const a=[...new Set(current)].sort().join(),b=[...new Set(next)].sort().join();
  return a===b?'unchanged':'ok';
}
