export type RoleId = "ti" | "rrhh" | "jefe" | "empleado" | "direccion";

export const ROLES: { id: RoleId; label: string; scope: string }[] = [
  { id: "ti", label: "Administrador de TI", scope: "Cuentas, configuración técnica y bitácoras. Sin acceso indiscriminado al contenido laboral." },
  { id: "rrhh", label: "Recursos Humanos", scope: "Administración funcional de empleados, documentos, vacaciones, novedades, evaluaciones y reportes permitidos." },
  { id: "jefe", label: "Jefatura", scope: "Trabajadores asignados y solicitudes de su equipo." },
  { id: "empleado", label: "Empleado", scope: "Sus propios datos, documentos autorizados, radicación de vacaciones y novedades, evaluaciones publicadas." },
  { id: "direccion", label: "Dirección", scope: "Indicadores agregados y reportes autorizados. Sin acceso automático a expedientes individuales." },
];

export type ModuleId = "M1" | "M2" | "M3" | "M4" | "M5" | "M6" | "TR";

export const REQ_STATES = [
  "Implementado y demostrable",
  "Simulado",
  "Pendiente de decisión empresarial",
  "No verificable sin backend o infraestructura",
  "Probado satisfactoriamente en el prototipo",
  "Defecto identificado",
] as const;
export type ReqState = (typeof REQ_STATES)[number];

export interface Requirement {
  code: string;
  description: string;
  module: ModuleId;
  story: string;
  criterion: string;
  testCase: string;
  expected: string;
  state: ReqState;
  evidence: string;
  limitation: string;
}

export const DEC_STATES = ["Pendiente", "En revisión", "Aprobada"] as const;
export type DecState = (typeof DEC_STATES)[number];

export interface Decision {
  code: string;
  topic: string;
  state: DecState;
  owner: string;
  notes: string;
  demoValue: string;
}

export interface Employee {
  id: string;
  document: string;
  name: string;
  position: string;
  area: string;
  hireDate: string;
  contract: string;
  managerId: string | null;
  status: "Activo" | "Inactivo";
}

export type FlowState = "Pendiente" | "Aprobada" | "Rechazada";

export interface VacationRequest { id: string; employeeId: string; from: string; to: string; days: number; state: FlowState }
export interface Novelty { id: string; employeeId: string; type: string; from: string; to: string; state: FlowState }
export interface HrDocument { id: string; employeeId: string; type: string; fileName: string; version: number; expires: string | null }
export interface Evaluation { id: string; employeeId: string; evaluatorId: string; cycle: string; state: "Pendiente" | "En curso" | "Publicada" }

export interface AuditEntry {
  id: number;
  at: string;
  role: RoleId;
  action: string;
  resource: string;
  detail: string;
}
