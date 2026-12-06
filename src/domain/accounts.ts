import { z } from 'zod';
export const accountRole=z.enum(['ti','rrhh','jefe','empleado','direccion']);
export const ROLE_LABELS={ti:'TI',rrhh:'Recursos Humanos',jefe:'Jefatura',empleado:'Empleado',direccion:'Dirección'};
export const accountRow=z.object({id:z.string().uuid(),name:z.string(),email:z.string(),role:accountRole.nullable(),enabled:z.boolean(),mustChange:z.boolean(),employeeId:z.string().uuid().nullable(),employeeCode:z.string().nullable(),employeeName:z.string().nullable(),mfaVerified:z.boolean()});
export const accountPage=z.object({ok:z.literal(true),items:z.array(accountRow),total:z.number(),stats:z.object({total:z.number(),enabled:z.number(),mfa:z.number(),pending:z.number()})});
export type AccountRow=z.infer<typeof accountRow>;
export function canManageOtherAccount(actorId:string,target:{id:string;role:string|null}){return actorId!==target.id&&target.role!=='ti';}
const optionalId=z.string().uuid().or(z.literal('')).optional();const optionalDay=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional();
export const accountFilters=z.object({search:z.string().trim().max(160),role:z.union([accountRole,z.literal('')]),state:z.enum(['','enabled','disabled']),page:z.number().int().min(1),pageSize:z.union([z.literal(10),z.literal(25),z.literal(50)]),site:optionalId,area:optionalId,project:optionalId,city:z.string().max(100).optional(),hireFrom:optionalDay,hireTo:optionalDay,terminationFrom:optionalDay,terminationTo:optionalDay});
export type AccountFilters=z.infer<typeof accountFilters>;
export const accountChange=z.discriminatedUnion('action',[
  z.object({action:z.literal('edit'),userId:z.string().uuid(),name:z.string().trim().min(1).max(160),role:accountRole.exclude(['ti']),employeeId:z.string().uuid().nullable()}),
  z.object({action:z.literal('enabled'),userId:z.string().uuid(),enabled:z.boolean()}),
  z.object({action:z.literal('sessions'),userId:z.string().uuid()}),
  z.object({action:z.literal('assignment_sync'),userId:z.string().uuid()}),
  z.object({action:z.enum(['assign','assignment_end']),userId:z.string().uuid(),employeeId:z.string().uuid(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
]).superRefine((change,ctx)=>{
  if(change.action!=='edit')return;
  const needsEmployee=change.role==='empleado'||change.role==='jefe';
  if(needsEmployee!==Boolean(change.employeeId))ctx.addIssue({code:'custom',message:needsEmployee?'Selecciona un empleado activo.':'Este rol no debe vincularse a una ficha.'});
});