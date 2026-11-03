import type { State } from './store';
import { validDate } from './hr-domain';
import type { Comparison, ReportFilters } from './suite-types';

export const percent = (numerator: number, denominator: number): number | null => denominator > 0 ? numerator / denominator * 100 : null;
export const displayNumber = (n: number | null, percentage = true) => n === null ? 'NO CALCULABLE' : `${n.toFixed(2)}${percentage ? ' %' : ''}`;
export function validFilters(f: ReportFilters) { return validDate(f.from) && validDate(f.to) && validDate(f.cutoff) && f.from <= f.to && f.cutoff >= f.from && f.cutoff <= f.to; }
export function historicalValue(s: State, id: string, field: 'area' | 'contract' | 'status', at: string, current: string) {
  return [...(s.hr.movements[id] ?? [])].filter(m => m.field === field && m.at.slice(0, 10) > at).sort((a, b) => b.at.localeCompare(a.at)).reduce((v, m) => m.before, current);
}
export function activeAt(s: State, id: string, at: string) {
  const e = s.employees.find(e => e.id === id); if (!e || e.hireDate > at) return false;
  const end = s.hr.terminationDates[id];
  if (end) return at < end;
  return historicalValue(s, id, 'status', at, e.status) === 'Activo';
}
export function reportData(s: State, f: ReportFilters) {
  const p = s.hr.suite.reportParameters;
  const matches = (id: string, at: string) => { const e = s.employees.find(e => e.id === id); return !!e && (!f.area || historicalValue(s, id, 'area', at, e.area) === f.area) && (!f.contract || historicalValue(s, id, 'contract', at, e.contract) === f.contract); };
  const atDate = (at: string) => s.employees.filter(e => activeAt(s, e.id, at) && matches(e.id, at));
  const start = atDate(f.from), end = atDate(f.to), active = atDate(f.cutoff);
  const retirements = s.employees.filter(e => { const d = s.hr.terminationDates[e.id]; return d && d >= f.from && d <= f.to && matches(e.id, d); });
  const population = p.population === 'Activos al corte' ? active : s.employees.filter(e => e.hireDate <= f.to && (!s.hr.terminationDates[e.id] || (s.hr.terminationDates[e.id] ?? '') >= f.from) && matches(e.id, f.cutoff));
  const ids = new Set(population.map(e => e.id));
  const schedules = s.hr.suite.schedules.filter(h => ids.has(h.employeeId) && h.date >= f.from && h.date <= f.to && activeAt(s, h.employeeId, h.date));
  const absences = s.hr.novelties.filter(n => ids.has(n.employeeId) && n.state === 'Aprobada' && p.eligibleTypes.includes(n.type) && n.from <= f.to && n.to >= f.from);
  // Hours must be explicitly recorded for a date; never infer them from day ranges.
  const absenceHours = absences.flatMap(n => (n.hours ?? []).filter(h => activeAt(s, n.employeeId, h.date))).filter(h => h.date >= f.from && h.date <= f.to);
  const scheduled = schedules.reduce((t, h) => t + h.hours, 0), absent = absenceHours.reduce((t, h) => t + h.hours, 0);
  const incompleteHours = absences.some(n => !(n.hours?.length));
  const documents = active.map(e => ({ employeeId: e.id, missing: p.requiredDocuments.filter(type => !s.hr.documents.some(d => d.employeeId === e.id && d.type === type && [...d.versions].filter(v => v.at.slice(0, 10) <= f.cutoff).sort((a, b) => b.version - a.version).slice(0, 1).some(v => (v.status === 'Vigente' || d.versions.some(next => next.version > v.version && next.at.slice(0, 10) > f.cutoff)) && (v.expires ? v.expires >= f.cutoff : !p.expiryRequired)))) }));
  const complete = documents.filter(d => d.missing.length === 0).length;
  const evaluations = s.hr.suite.evaluations.filter(e => e.published && matches(e.employeeId, f.cutoff) && s.hr.suite.cycles.some(c => c.id === e.cycleId && c.from <= f.to && c.to >= f.from));
  const areas = [...new Set(active.map(e => historicalValue(s, e.id, 'area', f.cutoff, e.area)))].map(area => ({ area, count: active.filter(e => historicalValue(s, e.id, 'area', f.cutoff, e.area) === area).length }));
  return { active, start: start.length, end: end.length, retirements, population, schedules, absences, documents, evaluations, areas, scheduled, absent, complete, incompleteHours, metrics: { active: active.length, turnover: percent(retirements.length, (start.length + end.length) / 2), absenteeism: incompleteHours ? null : percent(absent, scheduled), integrity: p.requiredDocuments.length ? percent(complete, documents.length) : null } };
}
export interface IndicatorInput { people: { id: string; area: string; hire: string; end: string }[]; schedules: { id: string; hours: number }[]; absences: { id: string; hours: number }[]; completeIds: string[]; area: string; from: string; to: string; cutoff: string }
export function calculateDataset(d: IndicatorInput, base: State) {
  // Feed independent synthetic source records through the same production selector.
  const source: State = { ...base, employees: d.people.map(e => ({ id: e.id, area: e.area, name: 'Sintético', document: `S-${e.id}`, hireDate: e.hire, status: e.end ? 'Inactivo' : 'Activo', contract: 'Fijo', position: 'Analista', managerId: null })), hr: { ...base.hr, movements: {}, terminationDates: Object.fromEntries(d.people.filter(e => e.end).map(e => [e.id, e.end])), documents: d.completeIds.map(id => ({ id: `D-${id}`, employeeId: id, type: 'Contrato', versions: [{ version: 1, fileName: 'muestra.pdf', expires: null, at: '2025-01-01T00:00:00Z', user: 'Sintético', restricted: false, status: 'Vigente', size: 0 }] })), novelties: d.absences.map((h, i) => ({ id: `N-${i}`, employeeId: h.id, type: 'Ausencia', from: d.cutoff, to: d.cutoff, state: 'Aprobada', history: [], reason: '', support: '', hours: [{ date: d.cutoff, hours: h.hours }] })), suite: { ...base.hr.suite, evaluations: [], reportParameters: { population: 'Activos al corte', eligibleTypes: ['Ausencia'], requiredDocuments: ['Contrato'], expiryRequired: false, frozen: true, illustrative: true }, schedules: d.schedules.map(h => ({ employeeId: h.id, date: d.cutoff, hours: h.hours })) } } };
  const m = reportData(source, { from: d.from, to: d.to, cutoff: d.cutoff, area: d.area, contract: '' }).metrics;
  return [m.active, m.turnover, m.absenteeism, m.integrity];
}
export const INDICATOR_DATASETS: { name: string; input: IndicatorInput; expected: (number | null)[] }[] = [
  { name: 'A · ingresos y retiro', input: { people: [{ id: '1', area: 'A', hire: '2025-01-01', end: '' }, { id: '2', area: 'A', hire: '2025-01-01', end: '2026-11-15' }, { id: '3', area: 'B', hire: '2026-11-10', end: '' }], schedules: [{ id: '1', hours: 160 }, { id: '3', hours: 80 }], absences: [{ id: '1', hours: 12 }], completeIds: ['1'], area: '', from: '2026-11-01', to: '2026-11-30', cutoff: '2026-11-30' }, expected: [2, 50, 5, 50] },
  { name: 'B · filtro área y corte', input: { people: [{ id: '1', area: 'A', hire: '2025-01-01', end: '' }, { id: '2', area: 'B', hire: '2025-01-01', end: '2026-11-15' }, { id: '3', area: 'A', hire: '2026-11-20', end: '' }], schedules: [{ id: '1', hours: 100 }, { id: '2', hours: 200 }], absences: [{ id: '1', hours: 7 }, { id: '2', hours: 80 }], completeIds: ['1'], area: 'A', from: '2026-11-01', to: '2026-11-30', cutoff: '2026-11-10' }, expected: [1, 0, 7, 100] },
  { name: 'C · población vacía', input: { people: [], schedules: [], absences: [], completeIds: [], area: '', from: '2026-11-01', to: '2026-11-30', cutoff: '2026-11-30' }, expected: [0, null, null, null] },
];
export function reportComparisons(base: State): Comparison[] { return INDICATOR_DATASETS.flatMap(d => calculateDataset(d.input, base).map((actual, i) => { const expected = d.expected[i] ?? null; const difference = actual === null || expected === null ? null : Math.abs(actual - expected); return { dataset: d.name, indicator: ['Plantilla activa', 'Rotación', 'Ausentismo', 'Integridad'][i] ?? '', actual, expected, difference, passed: actual === null || expected === null ? actual === expected : (difference ?? Infinity) <= (i === 0 ? 0 : .01) }; })); }