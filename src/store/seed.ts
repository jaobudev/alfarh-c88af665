import type { AuditEntry, Decision, Employee, Evaluation, HrDocument, Novelty, Requirement, VacationRequest, FlowState } from "./types";

// Deterministic PRNG so server and browser render identical demo data.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const FIRST = ["Ana", "Luis", "María", "Carlos", "Laura", "Jorge", "Sofía", "Andrés", "Paula", "Diego", "Camila", "Felipe", "Valentina", "Juan", "Daniela", "Sergio", "Natalia", "Óscar", "Lucía", "Mateo"];
const LAST = ["Prueba", "Demo", "Ficticio", "Ejemplo", "Muestra", "Simulado", "Ensayo", "Modelo", "Patrón", "Piloto"];
const AREAS = ["Operaciones", "Comercial", "Financiera", "Talento Humano", "Tecnología", "Logística"];
const POSITIONS = ["Analista", "Auxiliar", "Coordinador", "Profesional", "Técnico", "Asistente"];
const CONTRACTS = ["Indefinido", "Fijo", "Obra o labor"];

export function seedEmployees(): Employee[] {
  const r = rng(42);
  const list: Employee[] = [];
  for (let i = 1; i <= 200; i++) {
    const area = AREAS[Math.floor(r() * AREAS.length)]!;
    const y = 2012 + Math.floor(r() * 13);
    const m = 1 + Math.floor(r() * 12);
    list.push({
      id: `E${String(i).padStart(3, "0")}`,
      document: `DEMO-${100000 + i}`,
      name: `${FIRST[Math.floor(r() * FIRST.length)]!} ${LAST[Math.floor(r() * LAST.length)]!}`,
      position: i <= 6 ? `Jefe de ${AREAS[i - 1]!}` : POSITIONS[Math.floor(r() * POSITIONS.length)]!,
      area: i <= 6 ? AREAS[i - 1]! : area,
      hireDate: `${y}-${String(m).padStart(2, "0")}-01`,
      contract: CONTRACTS[Math.floor(r() * CONTRACTS.length)]!,
      managerId: i <= 6 ? null : `E00${AREAS.indexOf(area) + 1}`,
      status: r() < 0.94 ? "Activo" : "Inactivo",
    });
  }
  // Fixed demo employee for the "Empleado" profile, reporting to E001.
  Object.assign(list[11]!, { area: "Operaciones", managerId: "E001", status: "Activo" });
  return list;
}

const STORIES: { module: Requirement["module"]; story: string; desc: string }[] = [
  { module: "M1", story: "HU-M1-01", desc: "Crear y consultar ficha" },
  { module: "M1", story: "HU-M1-02", desc: "Actualización e historial" },
  { module: "M1", story: "HU-M1-03", desc: "Importación masiva de 100 filas" },
  { module: "M2", story: "HU-M2-01", desc: "Registrar documento del empleado (metadatos)" },
  { module: "M2", story: "HU-M2-02", desc: "Alertas de vencimiento 30, 15 y 7 días" },
  { module: "M2", story: "HU-M2-03", desc: "Consulta y descarga según permisos" },
  { module: "M3", story: "HU-M3-01", desc: "Consulta de saldo y escenarios" },
  { module: "M3", story: "HU-M3-02", desc: "Aprobar o rechazar vacaciones" },
  { module: "M3", story: "HU-M3-03", desc: "Validación de disponibilidad" },
  { module: "M4", story: "HU-M4-01", desc: "Registrar novedad" },
  { module: "M4", story: "HU-M4-02", desc: "Validar solapamiento de novedades" },
  { module: "M4", story: "HU-M4-03", desc: "Duplicidad y auditoría" },
  { module: "M5", story: "HU-M5-01", desc: "Configurar ciclo de evaluación" },
  { module: "M5", story: "HU-M5-02", desc: "Diligenciar evaluación" },
  { module: "M5", story: "HU-M5-03", desc: "Consultar resultados de desempeño" },
  { module: "M6", story: "HU-M6-01", desc: "Tablero de indicadores" },
  { module: "M6", story: "HU-M6-02", desc: "Filtrar y exportar reportes" },
  { module: "TR", story: "HU-TR-01", desc: "Administrar usuarios y perfiles" },
  { module: "TR", story: "HU-TR-02", desc: "Matriz de permisos por rol" },
  { module: "TR", story: "HU-TR-03", desc: "Bitácora de auditoría" },
  { module: "TR", story: "HU-TR-04", desc: "Configuración de parámetros" },
  { module: "TR", story: "HU-TR-05", desc: "Gestión de sesión" },
  { module: "TR", story: "HU-TR-06", desc: "Usabilidad y accesibilidad" },
  { module: "TR", story: "HU-TR-07", desc: "Mensajes y manejo de errores" },
];

export function seedRequirements(): Requirement[] {
  const reqs: Requirement[] = STORIES.map((s) => ({
    code: `RQ-${s.story.slice(3)}`,
    description: s.desc,
    module: s.module,
    story: s.story,
    criterion: ({ 'HU-M1-01': 'AC-01', 'HU-M1-02': 'AC-01', 'HU-M1-03': 'AC-02', 'HU-M2-01': 'AC-03 / AC-04', 'HU-M2-02': 'AC-03', 'HU-M2-03': 'AC-04', 'HU-M3-01': 'AC-05', 'HU-M3-02': 'AC-06', 'HU-M3-03': 'AC-06', 'HU-M4-01': 'AC-07', 'HU-M4-02': 'AC-07 / AC-08', 'HU-M4-03': 'AC-08', 'HU-M5-01': 'AC-09', 'HU-M5-02': 'AC-09 / AC-10', 'HU-M5-03': 'AC-10', 'HU-M6-01': 'AC-11', 'HU-M6-02': 'AC-12', 'HU-TR-01': 'AT-01', 'HU-TR-02': 'AT-02', 'HU-TR-03': 'AT-03', 'HU-TR-04': 'AT-04', 'HU-TR-05': 'AT-05', 'HU-TR-06': 'AT-06', 'HU-TR-07': 'AT-07' } as Record<string, string>)[s.story] ?? 'No asignado',
    testCase: `CP-${s.story.slice(3)}`,
    expected: `${s.desc}; conforme a criterios recibidos. DEC aprobadas; validación formal, infraestructura y firmas reales no acreditadas.`,
    state: 'Simulado',
    evidence: "",
    limitation: s.module === "TR" ? "Control solo en la interfaz; sin seguridad productiva" : "Datos en memoria; se pierden al recargar",
  }));
  for (let i = 1; i <= 7; i++) {
    reqs.push({
      code: `RQ-AT-0${i}`,
      description: ['Autenticación y sesiones', 'Autorización', 'Protección de datos', 'Respaldos', 'Rendimiento', 'Auditoría y seguridad', 'Manuales, capacitación y UAT'][i - 1] ?? '',
      module: "TR",
      story: "Transversal",
      criterion: `AT-0${i}`,
      testCase: `CP-AT-0${i}`,
      expected: ['Quinto fallo bloquea; MFA privilegiado y expiración simulados', 'Denegación por defecto; matriz rol/recurso/acción/alcance/finalidad', 'Datos ficticios; TLS, cifrado y llaves documentados', 'RPO ≤24 h; RTO ≤8 h; sin restauración real', '50 concurrentes; P95 ≤3 s; carga real pendiente', 'Auditoría temporal; crítico/alto abierto bloquea sin riesgo formal', 'Manuales y plan UAT; objetivo asistencia ≥90 %; sin firmas reales'][i - 1] ?? '',
      state: "No verificable sin backend o infraestructura",
      evidence: "",
      limitation: "Requiere backend o infraestructura real",
    });
  }
  return reqs;
}

const DECS = [
  "Diccionario de datos, campos obligatorios y catálogos de empleados",
  "Matriz de permisos por rol, acción, recurso, alcance y finalidad",
  "Tipos documentales, extensiones, tamaños, versionado y conservación",
  "Canales, destinatarios, horarios y reintentos de alertas",
  "Calendario laboral, festivos, proporcionalidad, anticipos, compensaciones y cancelaciones de vacaciones",
  "Catálogo de novedades, campos, soportes y reglas de solapamiento",
  "Escala, fórmula, competencias y ponderaciones de desempeño",
  "Diccionario de indicadores, población y fuentes",
  "Duración de sesiones, contraseñas, bloqueo y MFA",
  "Cifrado, secretos técnicos y retención de logs",
  "Frecuencia y retención de respaldos, restauración y RPO/RTO",
  "Parámetros de rendimiento y concurrencia",
  "Navegadores, resoluciones y accesibilidad",
  "Usuarios UAT, capacitación y mecanismo de firma",
];

export function seedDecisions(): Decision[] {
  return DECS.map((topic, i) => ({
    code: `DEC-${String(i + 1).padStart(2, "0")}`,
    topic,
    state: "Aprobada",
    owner: "Jair Otero",
    notes: "Aprobada por instrucción del 2026-11-03 para el prototipo. Parámetros no documentados siguen ilustrativos; no acredita validación empresarial, ejecución real ni firmas.",
    demoValue: "",
  }));
}

const pad = (n: number) => String(n).padStart(2, "0");
const day = (offset: number) => {
  const d = new Date(Date.UTC(2026, 10, 2) + offset * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const flow = (x: number): FlowState => (x < 0.45 ? "Pendiente" : x < 0.85 ? "Aprobada" : "Rechazada");

export function seedVacations(emps: Employee[]): VacationRequest[] {
  const r = rng(7);
  const out: VacationRequest[] = [];
  for (let i = 1; i <= 30; i++) {
    const e = i === 1 ? emps[11]! : emps[6 + Math.floor(r() * 194)]!;
    const start = Math.floor(r() * 60) - 10;
    const days = 3 + Math.floor(r() * 12);
    out.push({ id: `VAC-${pad(i)}`, employeeId: e.id, from: day(start), to: day(start + days), days, state: flow(r()) });
  }
  return out;
}

const NOV_TYPES = ["Incapacidad", "Licencia", "Permiso", "Calamidad doméstica"];
export function seedNovelties(emps: Employee[]): Novelty[] {
  const r = rng(11);
  const out: Novelty[] = [];
  for (let i = 1; i <= 24; i++) {
    const e = i === 1 ? emps[11]! : emps[6 + Math.floor(r() * 194)]!;
    const start = Math.floor(r() * 40) - 20;
    out.push({ id: `NOV-${pad(i)}`, employeeId: e.id, type: NOV_TYPES[Math.floor(r() * 4)]!, from: day(start), to: day(start + 1 + Math.floor(r() * 5)), state: flow(r()) });
  }
  return out;
}

const DOC_TYPES = ["Contrato", "Hoja de vida", "Certificado de estudios", "Examen médico", "Afiliación seguridad social"];
export function seedDocuments(emps: Employee[]): HrDocument[] {
  const r = rng(23);
  return emps.flatMap((e, i) => {
    const n = 1 + Math.floor(r() * 2);
    return Array.from({ length: n }, (_, k) => {
      const type = DOC_TYPES[Math.floor(r() * DOC_TYPES.length)]!;
      const exp = type === "Examen médico" || type === "Contrato" ? day(Math.floor(r() * 200) - 20) : null;
      return { id: `DOC-${i}-${k}`, employeeId: e.id, type, fileName: `${type.toLowerCase().replace(/ /g, "_")}_${e.id}.pdf`, version: 1, expires: exp };
    });
  });
}

export function seedEvaluations(emps: Employee[]): Evaluation[] {
  const r = rng(31);
  return emps.filter((e) => e.status === "Activo" && e.managerId).map((e, i) => {
    const x = r();
    return { id: `EVA-${i + 1}`, employeeId: e.id, evaluatorId: e.managerId!, cycle: "Ciclo demo 2026", state: x < 0.4 ? "Pendiente" : x < 0.6 ? "En curso" : "Publicada" };
  });
}

export function seedAudit(): AuditEntry[] {
  return [
    { id: 4, at: "2026-11-03T01:02:00Z", role: "rrhh", action: "Aprobación por instrucción", resource: "DEC-01–DEC-14", detail: "Jair Otero · todas las DEC pendientes aprobadas para el prototipo" },
    { id: 3, at: "2026-11-01T16:20:00Z", role: "rrhh", action: "Aprobar", resource: "Vacaciones", detail: "VAC-05 (dato de demostración)" },
    { id: 2, at: "2026-11-01T14:05:00Z", role: "jefe", action: "Revisar", resource: "Novedad", detail: "NOV-03 (dato de demostración)" },
    { id: 1, at: "2026-10-31T21:40:00Z", role: "ti", action: "Crear cuenta", resource: "Usuario", detail: "Cuenta demo (dato de demostración)" },
  ];
}
