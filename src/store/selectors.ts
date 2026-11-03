import { DEMO_TODAY, DEMO_USERS } from "./access";
import type { State } from "./store";
import { documentAllowed } from './hr-domain';

/** Employee ids whose individual records the current profile may see; null = aggregate only / none. */
export function scopedEmployeeIds(s: State): Set<string> | null {
  const me = DEMO_USERS[s.role].employeeId;
  if (s.role === "rrhh") return new Set(s.employees.map((e) => e.id));
  if (s.role === "jefe") return new Set(s.employees.filter((e) => e.managerId === me || e.id === me).map((e) => e.id));
  if (s.role === "empleado") return new Set(me ? [me] : []);
  return null;
}

function daysUntil(date: string) {
  return (Date.parse(date) - Date.parse(DEMO_TODAY)) / 86400000;
}

export function dashboardMetrics(s: State) {
  const ids = scopedEmployeeIds(s);
  const inScope = <T extends { employeeId: string }>(xs: T[]) => (ids ? xs.filter((x) => ids.has(x.employeeId)) : xs);
  const emps = ids ? s.employees.filter((e) => ids.has(e.id)) : s.employees;
  const vac = inScope(s.hr.vacations).filter((v) => ['Radicada', 'En revisión'].includes(v.state)).length;
  const nov = inScope(s.hr.novelties).filter((n) => ['Radicada', 'En revisión', 'Corrección'].includes(n.state)).length;
  const docs = inScope(s.documents).filter((d) => d.expires && daysUntil(d.expires) >= 0 && daysUntil(d.expires) <= 30).length;
  const evals = inScope(s.evaluations).filter((e) => e.state !== "Publicada").length;
  return {
    total: emps.length,
    active: emps.filter((e) => e.status === "Activo").length,
    pendingRequests: vac + nov,
    vac,
    nov,
    docs,
    evals,
  };
}

export interface Alert { id: string; text: string; to: string }

export function alertsFor(s: State): Alert[] {
  const ids = scopedEmployeeIds(s);
  const out: Alert[] = [];
  if (s.role === "ti") {
    out.push({ id: "ti-dec09", text: "DEC-01–DEC-14 aprobadas; controles técnicos de demostración disponibles", to: "/plataforma/configuracion" });
    return out;
  }
  if (s.role === "direccion") {
    out.push({ id: "dir-rep", text: "Indicadores del periodo disponibles (datos ficticios)", to: "/" });
    return out;
  }
  const inScope = <T extends { employeeId: string }>(xs: T[]) => xs.filter((x) => ids?.has(x.employeeId));
  s.hr.documentAlerts.filter(a => documentAllowed(s, a.employeeId, a.documentId, a.version, 'view')).forEach(a => out.push({ id: a.id, text: `${a.documentId} v${a.version} · hito ${a.milestone} días · ${a.generated}`, to: '/documentos' }));
  inScope(s.hr.events).forEach(e => out.push({ id: e.id, text: e.text, to: '/vacaciones' }));
  inScope(s.vacations).filter((v) => v.state === "Pendiente").slice(0, 3)
    .forEach((v) => out.push({ id: v.id, text: `Solicitud de vacaciones ${v.id} pendiente`, to: "/vacaciones" }));
  inScope(s.novelties).filter((n) => n.state === "Pendiente").slice(0, 3)
    .forEach((n) => out.push({ id: n.id, text: `Novedad ${n.id} (${n.type}) pendiente`, to: "/novedades" }));
  if (s.role !== "jefe")
    inScope(s.documents).filter((d) => d.expires && daysUntil(d.expires) >= 0 && daysUntil(d.expires) <= 30).slice(0, 3)
      .forEach((d) => out.push({ id: d.id, text: `${d.type} de ${d.employeeId} vence el ${d.expires}`, to: "/documentos" }));
  return out;
}
