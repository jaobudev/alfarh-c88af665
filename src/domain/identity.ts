import { z } from 'zod';
export const roleSchema = z.enum(['ti','rrhh','jefe','empleado','direccion']);
export const sessionSchema = z.object({ id:z.string().uuid(), displayName:z.string(), employeeId:z.string().uuid().nullable(), enabled:z.boolean(), mustChangePassword:z.boolean(), roles:z.array(roleSchema) });
export type AccountSession = z.infer<typeof sessionSchema>;
export const pageInput = z.object({ search:z.string().trim().max(160), page:z.number().int().min(1).max(100000), pageSize:z.union([z.literal(10),z.literal(25),z.literal(50),z.literal(100)]) });
export const cardSchema = z.object({ id:z.string().uuid(),code:z.string(),display_name:z.string(),document_type:z.string(),document_number:z.string(),status:z.enum(['activo','retirado']),hire_date:z.string(),termination_date:z.string().nullable(),site:z.string(),area:z.string(),position:z.string() });
export const employeePageSchema = z.object({denied:z.boolean(),total:z.number(),rows:z.array(cardSchema)});
export type EmployeePage = z.infer<typeof employeePageSchema>;
export type PageInput = z.infer<typeof pageInput>;
export const employeeDetailSchema=z.object({denied:z.boolean(),employee:z.object({code:z.string(),display_name:z.string(),status:z.string(),hire_date:z.string()}).optional(),history:z.array(z.object({id:z.string(),field:z.string(),previous_value:z.string().nullable(),next_value:z.string().nullable(),actor_id:z.string().nullable(),recorded_at:z.string()})).optional()});
export type EmployeeDetail = z.infer<typeof employeeDetailSchema>;
export class AccessPolicy {
  constructor(private readonly identity:AccountSession) {}
  canReadEmployees():boolean { return this.identity.enabled && this.identity.roles.some(role=>['rrhh','jefe','empleado'].includes(role)); }
  canReadTechnical():boolean { return this.identity.enabled && this.identity.roles.includes('ti'); }
}
