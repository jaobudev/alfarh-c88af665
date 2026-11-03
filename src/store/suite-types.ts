export interface Competency { name: string; weight: number }
export interface Cycle { id: string; name: string; from: string; to: string; min: number; max: number; competencies: Competency[]; assignments: { employeeId: string; evaluatorId: string }[]; state: 'Borrador' | 'Activo' | 'Cerrado'; illustrative: boolean }
export interface EvaluationRecord { id: string; employeeId: string; evaluatorId: string; cycleId: string; scores: number[]; observations: string; published: boolean; closed: boolean; history: { at: string; user: string; action: string; reason: string; scores: number[] }[] }
export interface ReportFilters { from: string; to: string; cutoff: string; area: string; contract: string }
export interface ReportParameters { population: 'Activos al corte' | 'Vínculos en el periodo'; eligibleTypes: string[]; requiredDocuments: string[]; expiryRequired: boolean; frozen: boolean; illustrative: boolean }
export interface Schedule { employeeId: string; date: string; hours: number }
export interface Comparison { dataset: string; indicator: string; actual: number | null; expected: number | null; difference: number | null; passed: boolean }
export interface Defect { id: string; severity: 'Crítico' | 'Alto' | 'Medio' | 'Bajo'; description: string; open: boolean; riskAccepted: boolean; acceptedBy: string; acceptedAt: string; reason: string }
export interface SuiteData { cycles: Cycle[]; evaluations: EvaluationRecord[]; reportParameters: ReportParameters; schedules: Schedule[]; comparisons: Comparison[]; performanceChecks: Comparison[]; session: { failures: number; lockedUntil: number; clock: number; expiresAt: number; mfa: boolean; authenticated: boolean }; policy: { lockMinutes: number; sessionMinutes: number; mfaPrivileged: boolean }; backups: { id: string; at: string; result: string; rpo: number; rto: number }[]; defects: Defect[]; release: string; attendance: { name: string; attended: boolean }[]; uat: { id: string; observation: string; resolved: boolean }[]; acceptance: string; message: string; error: boolean }
export type SuiteCommand =
  | { kind: 'saveCycle'; cycle: Cycle }
  | { kind: 'cycleState'; id: string; state: Cycle['state'] }
  | { kind: 'evaluationAccess'; id: string }
  | { kind: 'saveEvaluation'; id: string; scores: number[]; observations: string }
  | { kind: 'evaluationState'; id: string; action: 'publish' | 'close' | 'reopen'; reason: string }
  | { kind: 'performanceTests' }
  | { kind: 'reportParameters'; parameters: ReportParameters }
  | { kind: 'reportTests' }
  | { kind: 'reportAccess'; filters: ReportFilters; action: 'consult' | 'CSV' | 'XLSX'; report: string }
  | { kind: 'recordHours'; employeeId: string; date: string; hours: number; noveltyId: string; absentHours: number }
  | { kind: 'session'; action: 'fail' | 'login' | 'mfa' | 'advance' | 'reset' }
  | { kind: 'policy'; lockMinutes: number; sessionMinutes: number; mfaPrivileged: boolean }
  | { kind: 'backup' }
  | { kind: 'defect'; defect: Defect }
  | { kind: 'release' }
  | { kind: 'attendance'; name: string; attended: boolean }
  | { kind: 'uat'; observation: string }
  | { kind: 'acceptance' };