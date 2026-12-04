import { z } from 'zod';
import type { AccountSession } from './identity';

/** DEC-01.03 approved identification types (real records). Synthetic QA seed uses PRUEBA only. */
export const IDENTIFICATION_TYPES=['CC','CE','PA'] as const;
/** DEC-01.02 approved contract types. No labour conditions are inferred from them. */
export const CONTRACT_TYPES=['INDEFINIDO','FIJO','OBRA_LABOR','APRENDIZAJE','PRESTACION_SERVICIOS'] as const;
export const EMPLOYMENT_STATUS=['activo','retirado'] as const;

const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Fecha AAAA-MM-DD');
/** DEC-01.01 mandatory fields; DEC-01.05 termination date required for retirado and empty for activo;
 * DEC-01.04 manager required unless the position is explicitly configured as top hierarchy (checked server-side). */
export const employeeInputSchema=z.object({
  code:z.string().trim().regex(/^[A-Za-z0-9-]{1,20}$/,'code'),
  documentType:z.enum([...IDENTIFICATION_TYPES,'PRUEBA'] as const),
  documentNumber:z.string().trim().regex(/^[A-Za-z0-9-]{4,20}$/,'documentNumber'),
  givenNames:z.string().trim().min(1).max(80),
  familyNames:z.string().trim().min(1).max(80),
  siteCode:z.string().trim().min(1).max(20),
  areaCode:z.string().trim().min(1).max(20),
  positionCode:z.string().trim().min(1).max(20),
  contractType:z.enum(CONTRACT_TYPES),
  hireDate:date,
  status:z.enum(EMPLOYMENT_STATUS),
  terminationDate:date.nullable(),
  managerCode:z.string().trim().max(20),
});
export type EmployeeInput=z.infer<typeof employeeInputSchema>;

/** Value object mirroring the server rules so the form can explain errors before submitting.
 * The database use case (m1_validate_employee) remains the authority. */
export class EmployeeDraft {
  constructor(private readonly input:EmployeeInput,private readonly today:string=new Date().toISOString().slice(0,10)){}
  errors():string[]{
    const e:string[]=[]; const {hireDate,terminationDate,status}=this.input;
    if(hireDate>this.today) e.push('dates');
    if(terminationDate && terminationDate<hireDate) e.push('dates');
    if(status==='activo' && terminationDate) e.push('dates');
    if(status==='retirado' && !terminationDate) e.push('terminationRequired');
    if(this.input.managerCode && this.input.managerCode===this.input.code) e.push('managerSelf');
    return [...new Set(e)];
  }
  isValid(){ return this.errors().length===0; }
}

export const searchInputSchema=z.object({
  search:z.string().trim().max(160), site:z.string().max(20), area:z.string().max(20),
  status:z.union([z.literal(''),z.enum(EMPLOYMENT_STATUS)]), contract:z.string().max(30),
  page:z.number().int().min(1).max(100000), pageSize:z.union([z.literal(10),z.literal(25),z.literal(50),z.literal(100)]),
});
export type SearchInput=z.infer<typeof searchInputSchema>;
export const employeeRowSchema=z.object({id:z.string().uuid(),code:z.string(),display_name:z.string(),document_type:z.string(),document_number:z.string(),
  status:z.enum(EMPLOYMENT_STATUS),hire_date:z.string(),termination_date:z.string().nullable(),site:z.string(),area:z.string(),position:z.string(),contract:z.string(),synthetic:z.boolean()});
export const employeeSearchSchema=z.object({denied:z.boolean(),total:z.number(),rows:z.array(employeeRowSchema)});
export type EmployeeSearch=z.infer<typeof employeeSearchSchema>;
export const employeeCardSchema=z.object({denied:z.boolean(),canWrite:z.boolean().optional(),
  employee:z.object({id:z.string(),code:z.string(),display_name:z.string(),given_names:z.string(),family_names:z.string(),document_type:z.string(),document_number:z.string(),
    status:z.enum(EMPLOYMENT_STATUS),hire_date:z.string(),termination_date:z.string().nullable(),site_code:z.string(),site:z.string(),area_code:z.string(),area:z.string(),
    position_code:z.string(),position:z.string(),contract_code:z.string(),contract:z.string(),synthetic:z.boolean(),
    manager_code:z.string().nullable(),manager:z.string().nullable(),qa_hierarchy_root:z.boolean(),top_hierarchy:z.boolean()}).optional(),
  history:z.array(z.object({id:z.string(),field:z.string(),previous_value:z.string().nullable(),next_value:z.string().nullable(),actor:z.string(),recorded_at:z.string()})).optional()});
export type EmployeeCard=z.infer<typeof employeeCardSchema>;
const option=z.object({code:z.string(),label:z.string()});
export const catalogsSchema=z.object({denied:z.boolean(),sites:z.array(option).nullable().optional(),areas:z.array(option).nullable().optional(),
  positions:z.array(option.extend({area:z.string()})).nullable().optional(),contracts:z.array(option).nullable().optional(),documentTypes:z.array(option).nullable().optional()});
export type Catalogs=z.infer<typeof catalogsSchema>;
export const writeResultSchema=z.object({ok:z.boolean(),id:z.string().optional(),error:z.string().optional()});
export type WriteResult=z.infer<typeof writeResultSchema>;
export const importResultSchema=z.object({ok:z.boolean(),error:z.string().optional(),replayed:z.boolean().optional(),preview:z.boolean().optional(),
  accepted:z.number().optional(),rejected:z.number().optional(),rows:z.array(z.object({row:z.number(),ok:z.boolean(),error:z.string().nullable(),code:z.string().optional()})).optional()});
export type ImportResult=z.infer<typeof importResultSchema>;
export const aggregatesSchema=z.object({denied:z.boolean(),rows:z.array(z.object({site:z.string(),status:z.string(),contract:z.string(),total:z.number()})).optional()});
export type Aggregates=z.infer<typeof aggregatesSchema>;

/** Role/scope policy for M1 screens. The database re-checks every rule. */
export class EmployeePolicy {
  constructor(private readonly identity:AccountSession){}
  private has(r:AccountSession['roles'][number]){ return this.identity.enabled && this.identity.roles.includes(r); }
  canWrite(){ return this.has('rrhh'); }
  canSearch(){ return this.has('rrhh')||this.has('jefe')||this.has('empleado'); }
  canSeeAggregates(){ return this.has('rrhh')||this.has('direccion'); }
}

export const ERROR_MESSAGES:Record<string,string>={
  denied:'Tu cuenta no puede realizar esta operación.',duplicate_code:'Ya existe una ficha con ese código.',duplicate_document:'Ya existe una ficha con ese tipo y número de identificación.',
  batch_duplicate_code:'Código repetido dentro del mismo lote.',batch_duplicate_document:'Identificación repetida dentro del mismo lote.',
  dates:'Las fechas no son coherentes (ingreso futuro, retiro anterior al ingreso o activo con fecha de retiro).',siteCode:'Sede inexistente.',areaCode:'Área inexistente.',
  positionCode:'El cargo no pertenece al área indicada.',contractType:'Tipo de contrato no aprobado.',documentType:'Tipo de identificación no aprobado (CC, CE o PA).',
  documentNumber:'En el entorno académico usa FICTICIO- seguido de caracteres alfanuméricos; fuera de él, 4 a 20 letras o dígitos.',code:'Código interno no válido; en académico debe comenzar por ALFA- o QA-.',givenNames:'Nombres obligatorios.',familyNames:'Apellidos obligatorios.',academic_synthetic_required:'Durante la excepción solo se pueden guardar fichas marcadas como sintéticas por el servidor.',
  status:'Estado laboral no válido.',terminationRequired:'La fecha de retiro es obligatoria para fichas retiradas.',managerRequired:'El jefe inmediato es obligatorio (no hay cargos de máxima jerarquía aprobados).',
  managerSelf:'Una persona no puede ser su propio jefe.',managerCode:'El jefe inmediato indicado no existe.',manager_cycle:'La jefatura indicada crearía un ciclo.',manager_self:'Una persona no puede ser su propio jefe.',manager_required:'El jefe inmediato es obligatorio.',not_found:'La ficha no existe.',already_retired:'La ficha ya está dada de baja.',invalid:'Fila con formato inválido.',invalid_batch:'Lote no válido (1 a 100 filas).',
};
export const FIELD_LABELS:Record<string,string>={given_names:'Nombres',family_names:'Apellidos',site_id:'Sede',area_id:'Área',position_id:'Cargo',contract_type_id:'Tipo de contrato',
  status:'Estado laboral',hire_date:'Fecha de ingreso',termination_date:'Fecha de retiro',document_type:'Tipo de identificación',document_number:'Número de identificación',manager_employee_id:'Jefe inmediato'};
