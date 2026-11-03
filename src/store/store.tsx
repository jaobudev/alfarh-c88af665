import { createContext, useContext, useReducer, type ReactNode } from "react";
import { seedAudit, seedDecisions, seedDocuments, seedEmployees, seedNovelties, seedRequirements, seedVacations } from "./seed";
import type { AuditEntry, Decision, Employee, Evaluation, HrDocument, Novelty, Requirement, RoleId, VacationRequest } from "./types";
import type { HrCommand, HrData } from './hr-types';
import { applyHr, commandAudit, seedHr } from './hr-domain';
import { applySuite } from './suite-domain';
import type { SuiteCommand } from './suite-types';

// In-memory only: no localStorage/sessionStorage. Reload resets to seed.
export interface State {
  role: RoleId;
  employees: Employee[];
  vacations: VacationRequest[];
  novelties: Novelty[];
  documents: HrDocument[];
  evaluations: Evaluation[];
  readAlerts: string[];
  requirements: Requirement[];
  decisions: Decision[];
  audit: AuditEntry[];
  hr: HrData;
}

type Action =
  | { type: 'traceabilityExport'; filters: string }
  | { type: 'suite'; command: SuiteCommand }
  | { type: 'hr'; command: HrCommand }
  | { type: "setRole"; role: RoleId }
  | { type: "markAlertsRead"; ids: string[] }
  | { type: "updateRequirement"; code: string; patch: Partial<Requirement> }
  | { type: "updateDecision"; code: string; patch: Partial<Decision> };

function audit(s: State, action: string, resource: string, detail: string): AuditEntry[] {
  return [
    { id: (s.audit[0]?.id ?? 0) + 1, at: new Date().toISOString(), role: s.role, action, resource, detail },
    ...s.audit,
  ];
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'traceabilityExport':
      return { ...s, audit: audit(s, 'Exportar CSV de trazabilidad', 'Requisitos', a.filters) };
    case 'suite': {
      const next = applySuite(s, a.command);
      const detail = a.command.kind === 'reportAccess' ? `${a.command.action}; ${a.command.report}; ${a.command.filters.from}/${a.command.filters.to}; corte ${a.command.filters.cutoff}; área ${a.command.filters.area || 'Todas'}; contrato ${a.command.filters.contract || 'Todos'}` : a.command.kind;
      const evaluations = next.hr.suite.evaluations.map(e => ({ id: e.id, employeeId: e.employeeId, evaluatorId: e.evaluatorId, cycle: next.hr.suite.cycles.find(c => c.id === e.cycleId)?.name ?? e.cycleId, state: e.published ? 'Publicada' as const : 'En curso' as const }));
      const tested = (code: string) => code === 'RQ-M5-01' ? next.hr.suite.performanceChecks : code === 'RQ-M6-01' ? next.hr.suite.comparisons : [];
      return { ...next, evaluations, requirements: next.requirements.map(r => tested(r.code).length ? { ...r, state: tested(r.code).every(c => c.passed) ? 'Probado satisfactoriamente en el prototipo' : 'Defecto identificado', evidence: `${tested(r.code).filter(c => c.passed).length}/${tested(r.code).length} comparaciones sintéticas; no certificación empresarial` } : r), audit: audit(s, next.hr.suite.error ? 'Denegado / validación' : a.command.kind, 'M5–M6 / Transversal', detail) };
    }
    case 'hr': {
      const next = applyHr(s, a.command);
      return { ...next, audit: audit(s, next.hr.error ? 'Denegado / validación' : a.command.kind, 'M1–M4', commandAudit(s, a.command, next)) };
    }
    case "setRole":
      return { ...s, role: a.role, audit: audit(s, "Cambio de rol (demo)", "Sesión", a.role) };
    case "markAlertsRead":
      return { ...s, readAlerts: [...new Set([...s.readAlerts, ...a.ids])], audit: audit(s, "Marcar leídas", "Notificaciones", `${a.ids.length}`) };
    case "updateRequirement":
      if (!['rrhh', 'ti'].includes(s.role) || (a.patch.state === 'Probado satisfactoriamente en el prototipo' && (a.code.includes('AT-') || a.code === 'RQ-M6-01' && (!s.hr.suite.comparisons.length || !s.hr.suite.comparisons.every(c => c.passed))))) return { ...s, audit: audit(s, 'Denegado', 'Requisito', a.code) };
      return {
        ...s,
        requirements: s.requirements.map((r) => (r.code === a.code ? { ...r, ...a.patch } : r)),
        audit: audit(s, "Actualizar", "Requisito", a.code),
      };
    case "updateDecision":
      if (!['rrhh', 'ti'].includes(s.role)) return { ...s, audit: audit(s, 'Denegado', 'Decisión', a.code) };
      return {
        ...s,
        decisions: s.decisions.map((d) => (d.code === a.code ? { ...d, ...a.patch } : d)),
        audit: audit(s, "Actualizar", "Decisión", a.code),
      };
  }
}

export function initialState(): State {
  const employees = seedEmployees();
  const hr = seedHr(employees, seedDocuments(employees));
  return {
    role: "rrhh",
    employees,
    vacations: hr.vacations.map(v => ({ id: v.id, employeeId: v.employeeId, from: v.from, to: v.to, days: v.days, state: 'Pendiente' })),
    novelties: hr.novelties.map(n => ({ id: n.id, employeeId: n.employeeId, type: n.type, from: n.from, to: n.to, state: 'Pendiente' })),
    documents: seedDocuments(employees),
    evaluations: hr.suite.evaluations.map(e => ({ id: e.id, employeeId: e.employeeId, evaluatorId: e.evaluatorId, cycle: hr.suite.cycles.find(c => c.id === e.cycleId)?.name ?? e.cycleId, state: e.published ? 'Publicada' : 'En curso' })),
    readAlerts: [],
    requirements: seedRequirements(),
    decisions: seedDecisions(),
    audit: seedAudit(),
    hr,
  };
}

const Ctx = createContext<{ state: State; dispatch: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}
