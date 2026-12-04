# Configuración y alimentación académica — 04/12/2026

## Estado real
Construido y alimentado administrativamente en AlfaRH copia. **No es aceptación ni habilitación laboral**. No se ejecutaron Vitest, pruebas API/navegador/carga, UAT, respaldo o restauración; únicamente compilación automática y consultas descriptivas de recuentos. No se publicó, no se tocó el original y no se crearon cuentas.

## Autorizaciones
Las 24 claves de [DECISIONES-APROBADAS-2026-12-04.md](DECISIONES-APROBADAS-2026-12-04.md) quedaron aprobadas con su valor tipado y 24 entradas nuevas en decision_history, atribuidas a Jair Otero y al mensaje del 04/12/2026 18:36 UTC. Se conservan las anteriores: 35 aprobadas en total; únicamente security.activation_evidence permanece pendiente y nula. El UUID nulo utilizado para aprobaciones externas sigue el mecanismo previo del proyecto y NO representa una cuenta Auth.

## Consumo operativo
- M1: GER-GRAL y DIRECTOR-SEDE con atributo explícito de máxima jerarquía; 1 gerente y 4 directores sintéticos. Los identificadores siguen siendo ficticios. Contratos TEST sustituidos solo en estas fichas por 130 INDEFINIDO, 30 FIJO, 20 OBRA_LABOR, 10 APRENDIZAJE y 10 PRESTACION_SERVICIOS.
- M2: PDF/JPG/JPEG/PNG y 10.485.760 bytes; conservación de 10 años académicos sin eliminación automática. Requisitos documentales EPS/ARL/pensión requieren aplicabilidad individual, no presunciones legales. Formularios RRHH para aplicabilidad y autorización salarial. Certificado estándar y variante salarial solo con salario válido, evidencia y vigencia; no se sembró salario. PDF académicos sin firmas.
- M3: festivos de Ley 51 y Pascua/traslados; calendario 2025–2027 completo y ampliable. Reconocimiento proporcional por meses computables y fracción del mes, sin asignación automática a aprendizaje/prestación de servicios. Seed asume explícitamente tiempo computable de escenario sintético entre ingreso y corte/retiro; NO introduce una política legal de periodos excluidos. Anticipos requieren excepción RRHH y máximo 5; cancelación requiere 2 días hábiles o excepción, registra disfrute previo y libera solo lo no disfrutado. Reserva neta evita doble descuento. Carta PDF, firma manual/carga/verificación siguen siendo procesos reales, no datos sembrados.
- M4: 9 tipos autorizados con protección, obligación de soporte y elegibilidad; horas limitadas a jornada real, validación de solapes también en correcciones, referencias administrativas sin clínica. Seed usa periodos de un solo día, 4 horas, sin solapamientos; los soportes son PDF administrativos sintéticos, NO certificados clínicos auténticos.
- M5: 5 competencias y pesos 30/25/20/15/10; escala 1–5. Creación de ciclos incorpora los pesos aprobados; activación exige coincidencia con esa decisión. Históricos académicos segregados se consultan sin editar ni atribuirlos a evaluadores Auth inexistentes.
- M6: horas por fecha (8 h, lunes–viernes), festivos, ingreso/retiro y jornadas particulares. Licencias separadas de ausentismo; suma diaria acotada por jornada para evitar doble conteo; filtros históricos reconstruyen sede/área/cargo/contrato a corte. Integridad considera última versión disponible y aplicabilidad desconocida produce No calculable. Los registros M4 multidiarios exigen distribución diaria explícita validada por RRHH; no se presume uniformidad. Si falta distribución, el indicador muestra No calculable. Correcciones de total/fechas invalidan la distribución anterior. No equivale a control de asistencia.
- Notificaciones: 500 avisos académicos por ficha, segregados de notifications ligada a perfiles; visibles únicamente a su titular cuando exista cuenta válida y acceso acreditado. Ninguno genera outbox ni correo. Los eventos reales siguen su circuito de avisos internos/outbox retenido.
- Programador: configuración exacta aprobada 0 12 * * * (07:00 America/Bogota), pero scheduled_jobs.enabled=false y dependencia security.activation_evidence; **no se instaló cron activo**. Recuperación sigue idempotencia por versión/hito; no acredita puntualidad ni ejecución programada.
- Correo: email.sender aprobado como enabled=false, domain=null, provider=null. Trigger, liberación de retenidos y reserva de lotes respetan esa condición. Proveedor nulo; ningún envío.

## Procedencia administrativa y seguridad
seed_batches identifica la autorización real del procedimiento offline. Sus UUID son referencias de procedencia, NO personas ni identidades Auth. Las columnas seed_batch_id segregan esos registros; un trigger rechaza población no sintética. RLS/access_ready y los controles de sesiones NO fueron relajados. Las FK hacia perfiles no se eluden: evaluaciones y avisos sin cuentas quedan en academic_evaluations/academic_evaluation_scores/academic_notifications, no en tablas que exigen Auth.

Carga: scripts/seed/seed_m2_m6.py --upload-private-files usa únicamente la credencial administrativa de entorno, no la imprime ni la guarda. Primero sube PDF privados deterministas con SHA-256 y tamaño en metadata de almacenamiento; después scripts/seed/academic_data.sql se aplica mediante herramienta administrativa de datos de Lovable Cloud, nunca psql ni endpoints públicos. Solo enlaza objetos ya existentes con tamaño y hash registrado. Los dos primeros intentos de transporte no cargaron archivos; la conexión administrativa directa completó 980/980. Las claves de datos permiten reproceso sin duplicar; no se ejecutó una prueba formal de reproceso.

## Recuentos descriptivos observados
| Dato | Cantidad |
|---|---:|
| Fichas / activas / retiradas | 200 / 190 / 10 |
| Bogotá / Medellín / Cali / Barranquilla | 100 / 40 / 35 / 25 |
| PDF en almacenamiento privado | 980 |
| document_records / document_versions | 980 / 980 |
| vacation_requests / vacation_movements | 350 / 380 |
| novelties | 500 |
| evaluation_cycles / competencias | 4 / 5 |
| academic_evaluations / academic_evaluation_scores | 600 / 3000 |
| academic_notifications | 500 |
| employee_work_schedules | 200 |
| Fechas festivas 2025 / 2026 / 2027 | 17 / 18 / 18 |
| Tablas públicas / con RLS | 51 / 51 |
| profiles / evaluations ligadas a Auth / notifications ligadas a Auth | 0 / 0 / 0 |
| Cartas firmadas / autorizaciones salariales / email_outbox | 0 / 0 / 0 |

En 2025 dos festividades coinciden en una fecha: hay 18 festividades y 17 fechas distintas, conservadas con etiqueta compuesta. Vacaciones: 49 borrador, 49 radicada, 50 en aprobación, 50 aprobada, 51 rechazada, 51 cancelada y 50 disfrutada; son ESTADOS DE ESCENARIO SINTÉTICO, no aprobaciones humanas. Novedades: 100 en cada estado radicada/en_aprobacion/aprobada/rechazada/cancelada. Los recuentos no prueban permisos, algoritmos, idempotencia ni aceptación.

## Archivos y migraciones
- 0014: 24 autorizaciones, procedencia, jerarquía/contratos y estructuras segregadas.
- 0015: calendario colombiano, jornadas, reglas de anticipo/cancelación, requisitos y variantes salariales.
- 0016: indicadores dinámicos/históricos y licencias separadas.
- 0017: guardas de novedades/seed, ponderaciones y correo deshabilitado.
- 0018: operaciones RRHH de aplicabilidad, salario/jornada y consulta académica.
- 0019: reconocimiento proporcional, quinto cargo de jerarquía y avisos propios.
- 0020: contabilidad de cancelación parcial sin doble descuento.
- 0021–0022: horas diarias explícitas de novedades, consulta/vinculación de soportes y consistencia ante correcciones.
- Código: src/domain/modules.ts, src/lib/modules.functions.ts, src/lib/alfarh.functions.ts, pantallas M2–M6/inicio, DecisionRows y AcademicConfiguration. Metadatos únicos de las páginas conservados.

## Pendientes reales
1. SEG-02: bloqueo del endpoint Auth directo aún sin resolución soportada; no se acepta el riesgo.
2. Acreditar security.activation_evidence con evidencia real; después, aprovisionar cuentas y habilitar acceso. No se propone aprobarlo por declaración.
3. Instalar/activar el horario de vencimientos solo después del punto anterior; configuración conservada, no cron operativo hoy.
4. Dominio/proveedor verificados y nueva autorización expresa para habilitar correo; hasta entonces deshabilitado.
5. Datos individuales de aplicabilidad, jornadas particulares o salarios válidos para registros futuros reales; no políticas empresariales faltantes aprobadas tácitamente.
6. Pruebas integrales, medición 50 concurrentes/P95, respaldo/restauración medidos, UAT, capacitación y firmas reales: reservados para fase posterior.
7. Revisión antes de producción de referencia académica de conservación y plantillas. No se certifican obligaciones legales ni ISO/OWASP.
