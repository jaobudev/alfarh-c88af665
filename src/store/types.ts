export type RoleId = "admin" | "analista" | "jefe" | "empleado" | "auditor";

export const ROLES: { id: RoleId; label: string }[] = [
  { id: "admin", label: "Administrador" },
  { id: "analista", label: "Analista RR. HH." },
  { id: "jefe", label: "Jefe inmediato" },
  { id: "empleado", label: "Empleado" },
  { id: "auditor", label: "Auditor / Consulta" },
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

export interface AuditEntry {
  id: number;
  at: string;
  role: RoleId;
  action: string;
  resource: string;
  detail: string;
}
