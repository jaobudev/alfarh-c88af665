import { createContext, useContext, useReducer, type ReactNode } from "react";
import { seedDecisions, seedEmployees, seedRequirements } from "./seed";
import type { AuditEntry, Decision, Employee, Requirement, RoleId } from "./types";

// In-memory only: no localStorage/sessionStorage. Reload resets to seed.
export interface State {
  role: RoleId;
  employees: Employee[];
  requirements: Requirement[];
  decisions: Decision[];
  audit: AuditEntry[];
}

type Action =
  | { type: "setRole"; role: RoleId }
  | { type: "updateRequirement"; code: string; patch: Partial<Requirement> }
  | { type: "updateDecision"; code: string; patch: Partial<Decision> };

function audit(s: State, action: string, resource: string, detail: string): AuditEntry[] {
  return [
    { id: s.audit.length + 1, at: new Date().toISOString(), role: s.role, action, resource, detail },
    ...s.audit,
  ];
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "setRole":
      return { ...s, role: a.role, audit: audit(s, "Cambio de rol (demo)", "Sesión", a.role) };
    case "updateRequirement":
      return {
        ...s,
        requirements: s.requirements.map((r) => (r.code === a.code ? { ...r, ...a.patch } : r)),
        audit: audit(s, "Actualizar", "Requisito", a.code),
      };
    case "updateDecision":
      return {
        ...s,
        decisions: s.decisions.map((d) => (d.code === a.code ? { ...d, ...a.patch } : d)),
        audit: audit(s, "Actualizar", "Decisión", a.code),
      };
  }
}

export function initialState(): State {
  return {
    role: "admin",
    employees: seedEmployees(),
    requirements: seedRequirements(),
    decisions: seedDecisions(),
    audit: [],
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
