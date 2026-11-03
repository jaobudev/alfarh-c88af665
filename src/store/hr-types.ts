import type { Employee, RoleId } from './types';
import type { SuiteData } from './suite-types';

export interface Movement { at: string; role: RoleId; user: string; field: string; before: string; after: string }
export type Workflow = 'Borrador' | 'Radicada' | 'En revisión' | 'Aprobada' | 'Rechazada' | 'Cancelada' | 'Corrección';
export interface WorkflowEvent { at: string; user: string; state: Workflow; reason: string }
export interface Balance { recognized: number; adjustments: number; enjoyed: number; compensated: number }
export interface VacationRecord { id: string; employeeId: string; from: string; to: string; days: number; state: Workflow; history: WorkflowEvent[]; reserved: boolean; letter: string; signature: string }
export interface NoveltyRecord { id: string; employeeId: string; type: string; from: string; to: string; state: Workflow; reason: string; support: string; history: WorkflowEvent[]; hours?: { date: string; hours: number }[] }
export interface DocumentVersion { version: number; fileName: string; expires: string | null; at: string; user: string; restricted: boolean; status: 'Vigente' | 'Archivado'; size: number }
export interface DocumentRecord { id: string; employeeId: string; type: string; versions: DocumentVersion[] }
export interface DocumentAlert { id: string; documentId: string; employeeId: string; version: number; milestone: 30 | 15 | 7; generated: string }
export interface ImportResult { row: number; document: string; accepted: boolean; reason: string }
export interface NegativeResult { scenario: string; role: RoleId; resource: string; action: string; allowed: boolean; passed: boolean; at: string }
export interface Catalogs { areas: string[]; positions: string[]; contracts: string[]; documentTypes: string[]; identificationTypes: string[]; requiredEmployee: string[]; noveltyTypes: { name: string; support: boolean; reason: boolean }[]; vacationOverlap: 'pending' | 'block'; noveltyOverlap: 'pending' | 'block' }
export interface HrData { suite: SuiteData; catalogs: Catalogs; movements: Record<string, Movement[]>; employeeTypes: Record<string, string>; terminationDates: Record<string, string>; documents: DocumentRecord[]; documentAlerts: DocumentAlert[]; simulationDate: string; imports: ImportResult[]; negativeResults: NegativeResult[]; balances: Record<string, Balance>; vacations: VacationRecord[]; novelties: NoveltyRecord[]; events: { id: string; employeeId: string; text: string }[]; message: string; error: boolean }
export interface EmployeeInput extends Employee { documentType: string; endDate: string }
export type HrCommand =
  | { kind: 'saveEmployee'; employee: EmployeeInput }
  | { kind: 'importEmployees'; text: string }
  | { kind: 'catalog'; patch: Partial<Catalogs> }
  | { kind: 'simulationDate'; date: string }
  | { kind: 'simulateAlerts' }
  | { kind: 'negativeTests' }
  | { kind: 'saveDocument'; employeeId: string; documentId: string; type: string; fileName: string; expires: string; restricted: boolean; size: number }
  | { kind: 'documentAction'; employeeId: string; documentId: string; version: number; action: 'view' | 'download' }
  | { kind: 'saveVacation'; employeeId: string; from: string; to: string; days: number; draft: boolean }
  | { kind: 'vacationTransition'; id: string; state: Workflow; reason: string }
  | { kind: 'setBalance'; employeeId: string; balance: Balance }
  | { kind: 'saveNovelty'; id: string; employeeId: string; noveltyType: string; from: string; to: string; reason: string; support: string; draft: boolean }
  | { kind: 'noveltyTransition'; id: string; state: Workflow; reason: string };