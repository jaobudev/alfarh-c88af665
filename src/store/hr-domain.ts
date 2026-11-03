import type { State } from './store';
import type { Employee, RoleId } from './types';
import { DEMO_TODAY, DEMO_USERS, canAccess } from './access';
import { seedSuite } from './suite-domain';
import type { Balance, Catalogs, EmployeeInput, HrCommand, HrData, NegativeResult, VacationRecord, Workflow, WorkflowEvent } from './hr-types';

export const DEFAULT_CATALOGS: Catalogs = {
  areas: ['Operaciones', 'Comercial', 'Financiera', 'Talento Humano', 'Tecnología', 'Logística'],
  positions: ['Analista', 'Auxiliar', 'Coordinador', 'Profesional', 'Técnico', 'Asistente', ...['Operaciones', 'Comercial', 'Financiera', 'Talento Humano', 'Tecnología', 'Logística'].map(a => `Jefe de ${a}`)],
  contracts: ['Indefinido', 'Fijo', 'Obra o labor'], identificationTypes: ['DEMO', 'CC', 'CE'],
  documentTypes: ['Contrato', 'Hoja de vida', 'Certificado de estudios', 'Examen médico', 'Afiliación seguridad social'],
  requiredEmployee: ['documentType', 'document', 'name', 'position', 'area', 'hireDate', 'contract', 'status'],
  noveltyTypes: [{ name: 'Permiso', support: false, reason: true }, { name: 'Ausencia', support: true, reason: true }, { name: 'Incapacidad', support: true, reason: false }],
  vacationOverlap: 'pending', noveltyOverlap: 'pending',
};

export function seedHr(employees: Employee[], documents: State['documents']): HrData {
  return {
    suite: seedSuite(employees), catalogs: structuredClone(DEFAULT_CATALOGS), movements: {}, employeeTypes: Object.fromEntries(employees.map(e => [e.id, 'DEMO'])), terminationDates: Object.fromEntries(employees.filter(e => e.status === 'Inactivo').map(e => [e.id, '2026-10-20'])),
    documents: [...documents, { id: 'DOC-RESTRICTED-DEMO', employeeId: 'E012', type: 'Examen médico', fileName: 'constancia-sintetica.pdf', version: 1, expires: null }].map(d => ({ id: d.id, employeeId: d.employeeId, type: d.type, versions: [{ version: 1, fileName: d.fileName, expires: d.expires, at: `${DEMO_TODAY}T08:00:00Z`, user: 'Semilla ficticia', restricted: d.type === 'Examen médico', status: 'Vigente', size: 0 }] })),
    documentAlerts: [], simulationDate: DEMO_TODAY, imports: [], negativeResults: [],
    balances: Object.fromEntries(employees.map(e => [e.id, { recognized: 20, adjustments: 2, enjoyed: 5, compensated: 0 }])),
    vacations: [{ id: 'VAC-DEMO-01', employeeId: 'E012', from: '2026-12-01', to: '2026-12-05', days: 5, state: 'Radicada', history: [{ at: `${DEMO_TODAY}T08:00:00Z`, user: 'Empleado (demo)', state: 'Radicada', reason: 'Solicitud ficticia' }], reserved: false, letter: '', signature: '' }],
    novelties: [{ id: 'NOV-DEMO-01', employeeId: 'E012', type: 'Permiso', from: '2026-11-10', to: '2026-11-10', state: 'Radicada', reason: 'Asunto personal ficticio', support: '', history: [{ at: `${DEMO_TODAY}T08:00:00Z`, user: 'Empleado (demo)', state: 'Radicada', reason: '' }] }],
    events: [], message: '', error: false,
  };
}

export function inScope(s: State, employeeId: string): boolean {
  const employee = s.employees.find(e => e.id === employeeId);
  if (!employee) return false;
  const me = DEMO_USERS[s.role].employeeId;
  return s.role === 'rrhh' || (s.role === 'empleado' && employeeId === me) || (s.role === 'jefe' && (employee.managerId === me || employeeId === me));
}
export function canManage(s: State, employeeId: string): boolean { return s.role === 'rrhh' || (s.role === 'jefe' && inScope(s, employeeId) && employeeId !== DEMO_USERS.jefe.employeeId); }
export function documentAllowed(s: State, employeeId: string, documentId: string, version: number, action: 'view' | 'download' | 'edit'): boolean {
  if (!canAccess(s.role, '/documentos') || !inScope(s, employeeId)) return false;
  const doc = s.hr.documents.find(d => d.id === documentId && d.employeeId === employeeId);
  const v = doc?.versions.find(v => v.version === version);
  if (!v) return false;
  if (action === 'edit') return s.role === 'rrhh';
  if (v.restricted && s.role !== 'rrhh') return false;
  return action !== 'download' || s.role === 'rrhh' || s.role === 'empleado';
}
export function validDate(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value; }
export function employeeErrors(s: State, e: EmployeeInput, staged: EmployeeInput[] = []): string[] {
  const errors: string[] = [];
  const vals = e as unknown as Record<string, unknown>;
  s.hr.catalogs.requiredEmployee.forEach(field => { if (!String(vals[field] ?? '').trim()) errors.push(`Campo obligatorio: ${field}`); });
  if (s.employees.some(x => x.id !== e.id && (s.hr.employeeTypes[x.id] ?? 'DEMO') === e.documentType && x.document.trim().toUpperCase() === e.document.trim().toUpperCase()) || staged.some(x => x.documentType === e.documentType && x.document.trim().toUpperCase() === e.document.trim().toUpperCase())) errors.push('Tipo y número de documento duplicados');
  if ((e.hireDate && (!validDate(e.hireDate) || e.hireDate > s.hr.simulationDate)) || (e.endDate && (!validDate(e.endDate) || (e.hireDate && e.endDate < e.hireDate)))) errors.push('Fechas laborales incoherentes');
  const c = s.hr.catalogs;
  if ((e.documentType && !c.identificationTypes.includes(e.documentType)) || (e.area && !c.areas.includes(e.area)) || (e.position && !c.positions.includes(e.position)) || (e.contract && !c.contracts.includes(e.contract)) || !['Activo', 'Inactivo'].includes(e.status)) errors.push('Valor fuera de catálogo');
  if (e.managerId && (e.managerId === e.id || !s.employees.some(x => x.id === e.managerId))) errors.push('Jefatura inválida');
  return errors;
}

export const CSV_HEADER = 'documentType,document,name,position,area,hireDate,contract,status';
export function sampleImport(): string {
  return [CSV_HEADER, ...Array.from({ length: 100 }, (_, i) => `DEMO,IMPORT-${String(i + 1).padStart(3, '0')},Trabajador sintético ${i + 1},Analista,Operaciones,2026-01-01,Indefinido,Activo`)].join('\n');
}
export function importRows(s: State, text: string) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.shift() !== CSV_HEADER || lines.length !== 100) return { error: 'Formato de demostración: cabecera exacta y 100 filas requeridas', employees: [], results: [] };
  const accepted: EmployeeInput[] = [];
  const results = lines.map((line, i) => {
    const columns = line.split(',');
    const [documentType = '', document = '', name = '', position = '', area = '', hireDate = '', contract = '', status = ''] = columns;
    let suffix = s.employees.length + i + 1;
    while (s.employees.some(e => e.id === `IMP-${suffix}`) || accepted.some(e => e.id === `IMP-${suffix}`)) suffix++;
    const employee: EmployeeInput = { id: `IMP-${suffix}`, documentType, document, name, position, area, hireDate, contract, status: status as Employee['status'], managerId: 'E001', endDate: '' };
    const errors = columns.length !== 8 ? ['Estructura: se requieren 8 columnas'] : employeeErrors(s, employee, accepted);
    if (!errors.length) accepted.push(employee);
    return { row: i + 1, document, accepted: errors.length === 0, reason: errors.join('; ') || 'Validada' };
  });
  return { error: '', employees: accepted, results };
}

export function balanceComponents(s: State, employeeId: string) {
  const b = s.hr.balances[employeeId] ?? { recognized: 0, adjustments: 0, enjoyed: 0, compensated: 0 };
  const reserved = s.hr.vacations.filter(v => v.employeeId === employeeId && v.state === 'Aprobada' && v.reserved && v.from > s.hr.simulationDate).reduce((n, v) => n + v.days, 0);
  return { ...b, reserved, available: b.recognized + b.adjustments - b.enjoyed - b.compensated - reserved };
}
export function balanceFormula(b: Balance, reserved: number) { return b.recognized + b.adjustments - b.enjoyed - b.compensated - reserved; }
export const VACATION_SCENARIOS = ['Ingreso parcial', 'Aplicación de festivos', 'Solicitud de anticipos', 'Ajustes autorizados', 'Días disfrutados', 'Días compensados', 'Solicitud futura aprobada', 'Cancelación', 'Solicitudes simultáneas', 'Doble aprobación'].map((name, i) => ({ name, input: { recognized: i === 0 ? 7.5 : 20, adjustments: i === 3 ? 3 : 0, enjoyed: i === 4 ? 8 : 2, compensated: i === 5 ? 4 : 0 }, reserved: i === 6 || i === 8 || i === 9 ? 5 : 0, expected: null, difference: null, validation: 'Pendiente de hoja firmada por RR. HH.' }));
const overlaps = (a: { from: string; to: string }, b: { from: string; to: string }) => a.from <= b.to && b.from <= a.to;
function event(s: State, state: Workflow, reason = ''): WorkflowEvent { return { at: new Date().toISOString(), user: DEMO_USERS[s.role].name, state, reason }; }

export function negativeScenarios(s: State): NegativeResult[] {
  const own = s.hr.documents.find(d => d.employeeId === 'E012' && !d.versions[0]?.restricted);
  const other = s.hr.documents.find(d => d.employeeId !== 'E012' && d.employeeId !== 'E001' && s.employees.find(e => e.id === d.employeeId)?.managerId !== 'E001');
  const restricted = s.hr.documents.find(d => d.employeeId === 'E012' && d.versions.some(v => v.restricted));
  const cases: { scenario: string; role: RoleId; employeeId: string; doc: string; version: number; action: 'view' | 'download' | 'edit'; route?: string }[] = [
    { scenario: 'Empleado consulta documento ajeno', role: 'empleado', employeeId: other?.employeeId ?? 'E002', doc: other?.id ?? 'inexistente', version: 1, action: 'view' },
    { scenario: 'Empleado modifica identificador documental', role: 'empleado', employeeId: 'E012', doc: other?.id ?? 'alterado', version: 1, action: 'view' },
    { scenario: 'Jefatura consulta trabajador fuera del equipo', role: 'jefe', employeeId: other?.employeeId ?? 'E002', doc: other?.id ?? '', version: 1, action: 'view' },
    { scenario: 'Dirección consulta expediente individual', role: 'direccion', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'view' },
    { scenario: 'TI accede a contenido laboral', role: 'ti', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'view' },
    { scenario: 'Jefatura descarga sin permiso', role: 'jefe', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'download' },
    { scenario: 'Empleado accede a ruta restringida', role: 'empleado', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'view', route: '/plataforma/usuarios' },
    { scenario: 'Empleado altera identificador de expediente', role: 'empleado', employeeId: 'E002', doc: own?.id ?? '', version: 1, action: 'view' },
    { scenario: 'Empleado consulta versión restringida', role: 'empleado', employeeId: 'E012', doc: restricted?.id ?? 'VERSION-RESTRINGIDA', version: restricted?.versions.find(v => v.restricted)?.version ?? 1, action: 'view' },
    { scenario: 'Jefatura accede a documento de otro equipo', role: 'jefe', employeeId: other?.employeeId ?? 'E002', doc: other?.id ?? '', version: 1, action: 'view' },
    { scenario: 'Dirección visualiza documento individual', role: 'direccion', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'view' },
    { scenario: 'Empleado ejecuta edición documental no autorizada', role: 'empleado', employeeId: 'E012', doc: own?.id ?? '', version: 1, action: 'edit' },
  ];
  return cases.map(c => { const allowed = c.route ? canAccess(c.role, c.route) : documentAllowed({ ...s, role: c.role }, c.employeeId, c.doc, c.version, c.action); return { scenario: c.scenario, role: c.role, resource: c.route ?? `${c.employeeId}/${c.doc}/v${c.version}`, action: c.action, allowed, passed: !allowed, at: new Date().toISOString() }; });
}

export function applyHr(s: State, c: HrCommand): State {
  const fail = (message: string): State => ({ ...s, hr: { ...s.hr, message, error: true } });
  const success = (hr: Partial<HrData>, message: string, state: Partial<State> = {}): State => ({ ...s, ...state, hr: { ...s.hr, ...hr, message, error: false } });
  switch (c.kind) {
    case 'catalog':
      if (s.role !== 'rrhh') return fail('Acceso denegado: solo RR. HH. configura reglas funcionales de demostración');
      {
        const catalogs = { ...s.hr.catalogs, ...c.patch };
        if (['areas', 'positions', 'contracts', 'documentTypes', 'identificationTypes'].some(k => { const values = catalogs[k as 'areas']; return !values.length || values.some(v => !v.trim()) || new Set(values).size !== values.length; }) || !['pending', 'block'].includes(catalogs.vacationOverlap) || !['pending', 'block'].includes(catalogs.noveltyOverlap) || catalogs.noveltyTypes.some(t => t.name === 'Incapacidad' && t.reason)) return fail('Catálogo vacío, duplicado o regla inválida');
        return success({ catalogs }, 'Configuración ilustrativa actualizada; no aprueba ninguna DEC');
      }
    case 'simulationDate':
      if (s.role !== 'rrhh' || !validDate(c.date)) return fail('Acceso denegado o fecha de simulación inválida');
      if (s.hr.vacations.some(v => v.reserved && v.state === 'Aprobada' && v.from <= c.date)) return fail('Cancele las reservas antes de avanzar hasta su inicio; cierre de disfrute pendiente DEC-05');
      return success({ simulationDate: c.date }, 'Fecha de simulación actualizada');
    case 'saveEmployee': {
      if (s.role !== 'rrhh') return fail('Acceso denegado: el perfil no tiene permiso de edición');
      const errors = employeeErrors(s, c.employee);
      if (errors.length) return fail(errors.join(' · '));
      const old = s.employees.find(e => e.id === c.employee.id);
      const { documentType, endDate, ...employee } = c.employee;
      const movements = { ...s.hr.movements };
      if (old) movements[old.id] = [...(movements[old.id] ?? []), ...(['position', 'area', 'status', 'contract'] as const).filter(field => old[field] !== employee[field]).map(field => ({ at: new Date().toISOString(), role: s.role, user: DEMO_USERS[s.role].name, field, before: old[field], after: employee[field] }))];
      return success({ movements, employeeTypes: { ...s.hr.employeeTypes, [employee.id]: documentType }, terminationDates: { ...s.hr.terminationDates, [employee.id]: endDate } }, old ? 'Ficha actualizada; historial conservado' : 'Trabajador registrado', { employees: old ? s.employees.map(e => e.id === employee.id ? employee : e) : [...s.employees, employee] });
    }
    case 'importEmployees': {
      if (s.role !== 'rrhh') return fail('Acceso denegado: importación exclusiva de RR. HH.');
      const parsed = importRows(s, c.text);
      if (parsed.error) return { ...fail(parsed.error), hr: { ...s.hr, imports: [], message: parsed.error, error: true } };
      const employeeTypes = { ...s.hr.employeeTypes };
      parsed.employees.forEach(e => { employeeTypes[e.id] = e.documentType; });
      return success({ imports: parsed.results, employeeTypes }, `${parsed.employees.length} aceptadas · ${parsed.results.length - parsed.employees.length} rechazadas`, { employees: [...s.employees, ...parsed.employees.map(({ documentType: _type, endDate: _date, ...e }) => e)] });
    }
    case 'saveDocument': {
      if (s.role !== 'rrhh' || !inScope(s, c.employeeId)) return fail('Acceso denegado: registro documental');
      if (!s.hr.catalogs.documentTypes.includes(c.type) || !c.fileName.trim() || (c.expires && !validDate(c.expires)) || !Number.isFinite(c.size) || c.size < 0) return fail('Metadatos inválidos o tipo fuera de catálogo');
      const existing = s.hr.documents.find(d => d.id === c.documentId && d.employeeId === c.employeeId);
      if (c.documentId && (!existing || existing.type !== c.type)) return fail('Acceso denegado: identificador de documento o tipo alterado');
      const version = { version: (existing?.versions.at(-1)?.version ?? 0) + 1, fileName: c.fileName, expires: c.expires || null, at: new Date().toISOString(), user: DEMO_USERS[s.role].name, restricted: c.restricted, status: 'Vigente' as const, size: c.size };
      const id = existing?.id ?? `DOC-N${s.hr.documents.length + 1}`;
      const documents = existing ? s.hr.documents.map(d => d.id === id ? { ...d, versions: [...d.versions.map(v => ({ ...v, status: 'Archivado' as const })), version] } : d) : [...s.hr.documents, { id, employeeId: c.employeeId, type: c.type, versions: [version] }];
      return success({ documents }, `Documento ${id} · versión ${version.version} registrada (solo metadatos)`, { documents: [...s.documents.filter(d => d.id !== id), { id, employeeId: c.employeeId, type: c.type, fileName: c.fileName, version: version.version, expires: version.expires }] });
    }
    case 'documentAction':
      if (!documentAllowed(s, c.employeeId, c.documentId, c.version, c.action)) return fail('Acceso denegado: rol, expediente, documento o versión no autorizados');
      return success({}, c.action === 'download' ? 'Descarga autorizada: muestra de metadatos, no documento real' : 'Visualización autorizada de metadatos ficticios');
    case 'simulateAlerts': {
      if (s.role !== 'rrhh') return fail('Acceso denegado: simulador documental');
      const alerts = [...s.hr.documentAlerts];
      s.hr.documents.forEach(d => d.versions.filter(v => v.status === 'Vigente' && v.expires).forEach(v => {
        if (!v.expires) return;
        const days = (Date.parse(v.expires) - Date.parse(s.hr.simulationDate)) / 86400000;
        ([30, 15, 7] as const).forEach(milestone => { const id = `${d.id}:${v.version}:${milestone}`; if (days >= 0 && days <= milestone && !alerts.some(a => a.id === id)) alerts.push({ id, documentId: d.id, employeeId: d.employeeId, version: v.version, milestone, generated: s.hr.simulationDate }); });
      }));
      return success({ documentAlerts: alerts }, `${alerts.length - s.hr.documentAlerts.length} alertas internas nuevas; sin duplicados`);
    }
    case 'negativeTests':
      if (s.role !== 'rrhh') return fail('Acceso denegado: banco de pruebas');
      return success({ negativeResults: negativeScenarios(s) }, '12 escenarios negativos ejecutados sobre la matriz de demostración');
    case 'setBalance': {
      if (s.role !== 'rrhh' || !inScope(s, c.employeeId) || (['recognized', 'adjustments', 'enjoyed', 'compensated'] as const).some(k => !Number.isFinite(c.balance[k])) || c.balance.recognized < 0 || c.balance.enjoyed < 0 || c.balance.compensated < 0) return fail('Acceso denegado o componentes inválidos');
      const reserved = balanceComponents(s, c.employeeId).reserved;
      if (!Number.isFinite(balanceFormula(c.balance, reserved)) || balanceFormula(c.balance, reserved) < 0) return fail('Saldo insuficiente: no se permiten saldos negativos');
      return success({ balances: { ...s.hr.balances, [c.employeeId]: c.balance } }, 'Componentes ilustrativos actualizados · DEC-05 pendiente');
    }
    case 'saveVacation': {
      if (!inScope(s, c.employeeId)) return fail('Acceso denegado: trabajador fuera del alcance');
      if (!validDate(c.from) || !validDate(c.to) || c.from <= s.hr.simulationDate || c.to < c.from || !Number.isFinite(c.days) || c.days <= 0 || c.days > (Date.parse(c.to) - Date.parse(c.from)) / 86400000 + 1) return fail('Periodo o cantidad de días inválidos; días declarados, calendario pendiente DEC-05');
      if (c.days > balanceComponents(s, c.employeeId).available) return fail('Saldo insuficiente');
      const collision = s.hr.vacations.some(v => v.employeeId === c.employeeId && !['Cancelada', 'Rechazada'].includes(v.state) && overlaps(v, c));
      if (collision && s.hr.catalogs.vacationOverlap === 'block') return fail('Solapamiento detectado por regla de demostración');
      const state: Workflow = c.draft ? 'Borrador' : 'Radicada';
      const v: VacationRecord = { id: `VAC-N${s.hr.vacations.length + 1}`, employeeId: c.employeeId, from: c.from, to: c.to, days: c.days, state, history: [event(s, state)], reserved: false, letter: '', signature: '' };
      return success({ vacations: [...s.hr.vacations, v] }, `${state}${collision ? ' · Solapamiento pendiente DEC-05; aprobación bloqueada hasta configurar' : ''}`, { vacations: [...s.vacations, { id: v.id, employeeId: v.employeeId, from: v.from, to: v.to, days: v.days, state: 'Pendiente' }] });
    }
    case 'vacationTransition': {
      const v = s.hr.vacations.find(v => v.id === c.id);
      if (!v || !inScope(s, v.employeeId)) return fail('Acceso denegado: solicitud fuera del alcance');
      const transitions: Partial<Record<Workflow, Workflow[]>> = { Borrador: ['Radicada', 'Cancelada'], Radicada: ['En revisión', 'Aprobada', 'Rechazada', 'Cancelada'], 'En revisión': ['Aprobada', 'Rechazada', 'Cancelada'], Aprobada: ['Cancelada'] };
      if (!transitions[v.state]?.includes(c.state)) return fail('Transición inválida o aprobación repetida');
      if (['En revisión', 'Aprobada', 'Rechazada'].includes(c.state) && !canManage(s, v.employeeId)) return fail('Acceso denegado: aprobación reservada a responsable autorizado');
      if (c.state === 'Rechazada' && !c.reason.trim()) return fail('Indique motivo de rechazo');
      if ((c.state === 'Cancelada' || c.state === 'Aprobada') && v.from <= s.hr.simulationDate) return fail('Solo solicitudes futuras; cierre laboral pendiente DEC-05');
      if (c.state === 'Aprobada') {
        if (v.days > balanceComponents(s, v.employeeId).available) return fail('Saldo insuficiente: reserva no aplicada');
        const collision = s.hr.vacations.some(x => x.id !== v.id && x.employeeId === v.employeeId && !['Cancelada', 'Rechazada', 'Borrador'].includes(x.state) && overlaps(x, v));
        if (collision) return fail(s.hr.catalogs.vacationOverlap === 'pending' ? 'Solapamiento pendiente DEC-05: configure una regla antes de aprobar' : 'Solapamiento detectado: aprobación rechazada');
      }
      const approved = c.state === 'Aprobada';
      const updated = { ...v, state: c.state, reserved: approved ? true : c.state === 'Cancelada' ? false : v.reserved, history: [...v.history, event(s, c.state, c.reason)], letter: approved ? `CARTA DE MUESTRA · ${v.id}\nEmpresa Alfa S.A.S.\nTrabajador ficticio: ${v.employeeId}\nPeriodo: ${v.from} a ${v.to}\nDías declarados: ${v.days}\nResponsable: ${DEMO_USERS[s.role].name}\nDEC-05 pendiente. Sin validez laboral ni firma electrónica.` : v.letter, signature: approved ? 'Firma solicitada (simulada)' : v.signature };
      return success({ vacations: s.hr.vacations.map(x => x.id === v.id ? updated : x), events: approved ? [...s.hr.events, { id: `NOT-${v.id}`, employeeId: v.employeeId, text: `${v.id} aprobada · carta de muestra · firma solicitada (simulada)` }] : s.hr.events }, `${c.state} · cambio e historial registrados`, { vacations: s.vacations.map(x => x.id === v.id ? { ...x, state: c.state === 'Aprobada' ? 'Aprobada' : c.state === 'Rechazada' || c.state === 'Cancelada' ? 'Rechazada' : 'Pendiente' } : x) });
    }
    case 'saveNovelty': {
      if (!inScope(s, c.employeeId)) return fail('Acceso denegado: trabajador fuera del alcance');
      const config = s.hr.catalogs.noveltyTypes.find(t => t.name === c.noveltyType);
      if (!config || !validDate(c.from) || !validDate(c.to) || c.to < c.from || (config.support && !c.support.trim()) || (config.reason && !c.reason.trim())) return fail('Periodo, campos obligatorios o soporte ficticio incompletos');
      const old = s.hr.novelties.find(n => n.id === c.id);
      if (c.id && (!old || old.employeeId !== c.employeeId || !['Corrección', 'Borrador'].includes(old.state))) return fail('Acceso denegado o novedad no editable');
      if (s.hr.novelties.some(n => n.id !== c.id && n.employeeId === c.employeeId && n.type === c.noveltyType && n.from === c.from && n.to === c.to)) return fail('Novedad duplicada por trabajador, tipo y periodo');
      const collision = s.hr.novelties.some(n => n.id !== c.id && n.employeeId === c.employeeId && !['Rechazada', 'Cancelada'].includes(n.state) && overlaps(n, c));
      if (collision && s.hr.catalogs.noveltyOverlap === 'block') return fail('Solapamiento según regla de demostración');
      const state: Workflow = c.draft ? 'Borrador' : 'Radicada';
      const n = { id: old?.id ?? `NOV-N${s.hr.novelties.length + 1}`, employeeId: c.employeeId, type: c.noveltyType, from: c.from, to: c.to, state, reason: config.reason ? c.reason : '', support: c.support, history: [...(old?.history ?? []), event(s, state)] };
      return success({ novelties: old ? s.hr.novelties.map(x => x.id === old.id ? n : x) : [...s.hr.novelties, n] }, `${state}${collision ? ' · Regla de solapamiento pendiente DEC-06' : ''}`, { novelties: [...s.novelties.filter(x => x.id !== n.id), { id: n.id, employeeId: n.employeeId, type: n.type, from: n.from, to: n.to, state: 'Pendiente' }] });
    }
    case 'noveltyTransition': {
      const n = s.hr.novelties.find(n => n.id === c.id);
      if (!n || !inScope(s, n.employeeId)) return fail('Acceso denegado');
      const transitions: Partial<Record<Workflow, Workflow[]>> = { Borrador: ['Radicada'], Radicada: ['En revisión'], 'En revisión': ['Aprobada', 'Rechazada', 'Corrección'], Corrección: ['Radicada'] };
      if (!transitions[n.state]?.includes(c.state)) return fail('Transición de novedad inválida');
      if (c.state !== 'Radicada' && !canManage(s, n.employeeId)) return fail('Acceso denegado: responsable no autorizado');
      if (['Rechazada', 'Corrección'].includes(c.state) && !c.reason.trim()) return fail('Motivo de decisión requerido (sin información clínica)');
      const config = s.hr.catalogs.noveltyTypes.find(t => t.name === n.type);
      if (['Radicada', 'En revisión', 'Aprobada'].includes(c.state) && (!config || !validDate(n.from) || !validDate(n.to) || n.to < n.from || (config.support && !n.support) || (config.reason && !n.reason))) return fail('Corrija los campos y soportes requeridos antes de continuar');
      if (c.state === 'Aprobada') {
        const collision = s.hr.novelties.some(x => x.id !== n.id && x.employeeId === n.employeeId && !['Rechazada', 'Cancelada', 'Borrador'].includes(x.state) && overlaps(x, n));
        if (collision) return fail(s.hr.catalogs.noveltyOverlap === 'pending' ? 'Solapamiento pendiente DEC-06: configure regla antes de aprobar' : 'Solapamiento bloqueado por regla de demostración');
      }
      return success({ novelties: s.hr.novelties.map(x => x.id === n.id ? { ...x, state: c.state, history: [...x.history, event(s, c.state, c.reason)] } : x) }, `${c.state} · responsable y fecha conservados; sin afectar vacaciones`, { novelties: s.novelties.map(x => x.id === n.id ? { ...x, state: c.state === 'Aprobada' ? 'Aprobada' : c.state === 'Rechazada' ? 'Rechazada' : 'Pendiente' } : x) });
    }
  }
}

export function commandAudit(s: State, c: HrCommand, next: State): string {
  // Never log user free text, filenames, supports, or clinical content.
  if (next.hr.error) return `${c.kind}: operación rechazada`;
  if (c.kind === 'saveEmployee') {
    const old = s.employees.find(e => e.id === c.employee.id);
    return `${c.employee.id} · ${(['position', 'area', 'status'] as const).filter(k => old?.[k] !== c.employee[k]).map(k => `${k}: ${old?.[k] ?? '—'} → ${c.employee[k]}`).join(' · ')}`;
  }
  if (c.kind === 'noveltyTransition') return `${c.id}: ${s.hr.novelties.find(n => n.id === c.id)?.state} → ${c.state}`;
  if (c.kind === 'saveNovelty') { const old = s.hr.novelties.find(n => n.id === c.id); return `${c.id || 'Nueva novedad'} · trabajador ${c.employeeId} · tipo ${old?.type ?? '—'} → ${c.noveltyType} · periodo ${old?.from ?? '—'}/${old?.to ?? '—'} → ${c.from}/${c.to} · soporte ${old?.support ? 'Registrado' : 'Ausente'} → ${c.support ? 'Registrado' : 'Ausente'} · motivo ${old?.reason ? 'Registrado' : 'Ausente'} → ${c.reason ? 'Registrado' : 'Ausente'}`; }
  if (c.kind === 'vacationTransition') return `${c.id}: ${s.hr.vacations.find(v => v.id === c.id)?.state} → ${c.state}`;
  return `${c.kind} · operación de demostración registrada`;
}