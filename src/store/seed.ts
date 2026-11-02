import type { Decision, Employee, Requirement } from "./types";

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
    const area = AREAS[Math.floor(r() * AREAS.length)];
    const y = 2012 + Math.floor(r() * 13);
    const m = 1 + Math.floor(r() * 12);
    list.push({
      id: `E${String(i).padStart(3, "0")}`,
      document: `DEMO-${100000 + i}`,
      name: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      position: i <= 6 ? `Jefe de ${AREAS[i - 1]}` : POSITIONS[Math.floor(r() * POSITIONS.length)],
      area: i <= 6 ? AREAS[i - 1] : area,
      hireDate: `${y}-${String(m).padStart(2, "0")}-01`,
      contract: CONTRACTS[Math.floor(r() * CONTRACTS.length)],
      managerId: i <= 6 ? null : `E00${AREAS.indexOf(area) + 1}`,
      status: r() < 0.94 ? "Activo" : "Inactivo",
    });
  }
  return list;
}

const STORIES: { module: Requirement["module"]; story: string; desc: string }[] = [
  { module: "M1", story: "HU-M1-01", desc: "Registrar empleado con datos básicos" },
  { module: "M1", story: "HU-M1-02", desc: "Consultar y filtrar empleados" },
  { module: "M1", story: "HU-M1-03", desc: "Actualizar o inactivar empleado" },
  { module: "M2", story: "HU-M2-01", desc: "Registrar documento del empleado (metadatos)" },
  { module: "M2", story: "HU-M2-02", desc: "Consultar documentos y versiones" },
  { module: "M2", story: "HU-M2-03", desc: "Alertas de vencimiento documental" },
  { module: "M3", story: "HU-M3-01", desc: "Solicitar vacaciones" },
  { module: "M3", story: "HU-M3-02", desc: "Aprobar o rechazar vacaciones" },
  { module: "M3", story: "HU-M3-03", desc: "Consultar saldo de vacaciones" },
  { module: "M4", story: "HU-M4-01", desc: "Registrar novedad" },
  { module: "M4", story: "HU-M4-02", desc: "Validar solapamiento de novedades" },
  { module: "M4", story: "HU-M4-03", desc: "Aprobar y consultar novedades" },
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
    description: s.desc + " (título provisional)",
    module: s.module,
    story: s.story,
    criterion: "Por confirmar (AC)",
    testCase: `CP-${s.story.slice(3)}`,
    expected: "Por confirmar con la Complementación técnica",
    state: s.story === "HU-TR-02" || s.story === "HU-TR-05" ? "Simulado" : "Pendiente de decisión empresarial",
    evidence: "",
    limitation: s.module === "TR" ? "Control solo en la interfaz; sin seguridad productiva" : "Datos en memoria; se pierden al recargar",
  }));
  for (let i = 1; i <= 7; i++) {
    reqs.push({
      code: `RQ-AT-0${i}`,
      description: `Atributo técnico AT-0${i} (texto por incorporar)`,
      module: "TR",
      story: "Transversal",
      criterion: `AT-0${i}`,
      testCase: `CP-AT-0${i}`,
      expected: "Por confirmar",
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
    state: "Pendiente",
    owner: "Por asignar",
    notes: "",
    demoValue: "",
  }));
}
