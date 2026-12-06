# AlfaRH · Construcción real fase 1
## Integración Beta 0041–0047 — 06/12/2026
- [x] Recuperar candidato corregido 6113242f, validar 48/48 archivos del manifiesto, alcance público, dependencias, recuentos y ausencia de cambios Auth/Storage/cron.
- [x] Conservar 16 definiciones previas y preparar reversión versionada con 7 guardas en docs/BETA-ROLLBACK-0041-0047-NO-APLICADO.sql; no reabrir acceso directo a puntajes.
- [x] Integrar main por avance directo 44e41b7 → 6113242f, sin fuerza; PR #1 fusionado y workspace sincronizado.
- [x] Aplicar 0041–0047 mediante el mecanismo versionado; 0048 verifica objetos/columnas/funciones/RLS y programador deshabilitado. Tipos regenerados. Postflight: 72/72 tablas con RLS, 194 perfiles, 200 empleados, 980 documentos, 351 vacaciones, 501 novedades y 981 objetos privados; 23 funciones nuevas sin ejecución anónima y seis internas sin acceso authenticated.
- [x] Compilación del preview OK y cinco archivos/13 pruebas dirigidas aprobadas; sin suite integral/UAT/AT. SEG-02 sigue abierto, evidencia empresarial pendiente, excepción académica activa, correo y programador deshabilitados. Historial final inspeccionado: 49 migraciones aplicadas, consistente y sin hallazgos.

## Ampliación Beta autorizada — 05/12/2026
- [x] Decisión adicional: 0038–0039 registran autorización, 25 reglas versionadas por vínculo en Configurar Empresa (TI), resolución única fechada y excepciones contextuales RRHH con evidencia/revisión/vigencia; expediente/alertas/M6 comparten criterio y conservan antecedentes. Siete comprobaciones puntuales TS y cuatro SQL correctas; compilación automática OK, datos/cuentas preservados.
- [ ] Comprobar desde sesiones TI/RRHH válidas la edición de reglas y excepción contextual: no se usó la cuenta titular ni se fabricó MFA; la verificación autenticada requiere acceso QA AAL2 autorizado.
- [x] A/B base: configuración empresarial versionada (0032), CRUD de catálogos/relaciones, logo/favicon raster privado, tres paletas, marca en login/header/metadatos y nuevas inscripciones TOTP; contactos/dominios futuros sin alterar gates. UI autenticada pendiente de comprobación con cuenta QA AAL2.
- [ ] A/B: permisos dinámicos efectivos, delegación restringida y recuperación con proveedor verificado (sin habilitar correo externo).
- [x] C base: exportación CSV/JSON de listado sin credenciales y filtros SQL por sede/ciudad/área/proyecto/fechas (0037); sin cambios de cuentas.
- [ ] C completar: controles visibles de filtros avanzados, importación CSV/JSON, vista previa/resultados por fila e informe de errores.
- [x] D base: 200 remuneraciones COP ficticias exactas con vigencias/historial privado (0034–0035); ficha RRHH/titular y certificado con remuneración solo RRHH. Tres comprobaciones exactitud COP correctas; flujo autenticado pendiente.
- [x] E/G base: centro paginado/contador de notificaciones y recibos académicos separados; tickets propios y atención TI con historial/avisos internos (0033). No adjuntos todavía; flujo autenticado pendiente de QA AAL2.
- [x] E/F: eventos nuevos de vacaciones/novedades/evaluaciones y revisión manual idempotente de disfrute pendiente; registros con correlación/clase/severidad/filtros/exportación y errores diferenciados (0036).
- [ ] E/F/G completar: programación/recordatorios completos, ejecución automática al abrir panel, adjuntos soporte privados y comprobaciones autenticadas.
- [ ] H/I: plantillas versionadas, observaciones documentales y cargas pendientes revisión con vínculos transaccionales.
- [ ] J/K: causa del error de reportes todavía no reproducida; sin registros recientes y cálculo aislado bloqueado por permisos de la conexión operadora. Añadidas referencias/códigos seguros para siguiente reproducción. Filtros/gráficos ampliados y programación de desempeño pendientes.
- [x] Verificar login Beta escritorio/móvil sin desbordamiento ni errores; seis comprobaciones puntuales de imágenes/COP pasaron; compilación automática OK. Recuentos finales: 194 perfiles, 200 empleados, 981 versiones (980 previas + 1 existente al iniciar), 351 vacaciones, 501 novedades, 600 evaluaciones académicas, 500 avisos académicos, una decisión pendiente. No se usó la cuenta TI ni se modificaron credenciales/MFA.
- [ ] Verificación autenticada de configuración/soporte/notificaciones/remuneración y refinamiento Beta restante; requiere cuenta QA válida sin fabricar AAL2. No se declaró aceptación ni resolución SEG-02.

## Intervención de producto utilizable — 05/12/2026
- [x] Corregir vinculación de cuentas: 42703 confirmado en registros; 0031 separa campo de evaluador por tabla, cinco comprobaciones temporales correctas y errores/reversión veraces; sin tocar cuentas ni credenciales.
- [x] Usuarios: consulta paginada con estados reales, alta individual, edición atómica, sesiones y recuperación de otras cuentas; selector mínimo TI y asignaciones (implementados; aceptación autenticada pendiente).
- [x] Asistente de cuentas iniciales/lotes con selección, conciliación, progreso por cuenta y entrega privada de credenciales (implementado; no ejecutado por el agente).
- [x] Navegación lateral, aviso discreto, indicadores y selección de ficha; lectura académica autorizada sin fabricar actores.
- [x] Recuentos preservados y cambios anteriores guardados en 379953d; comprobaciones de identidad y acceso sin sesión documentadas, sin pruebas integrales.
- [x] Titular confirmó que la tabla Usuarios muestra su cuenta TI.
- [ ] Verificar creación desde TI autenticado: reintento del titular después de corregir la vinculación; no usar su cuenta, crear otra TI ni simular MFA.
- [x] Normalizar PostgreSQL, datos sintéticos y decisiones nulas; aplicar migraciones.
- [x] Roles administrados, acceso por registro, campos separados y storage privado cerrado.
- [x] Login/sesión/logout reales y sustituir superficies demo por rutas protegidas.
- [x] Clases, repositorios y consultas M1 auditadas con paginación e historial.
- [x] Pruebas: 89 tests (79 históricos +10 nuevos), negativos API con cinco roles, navegador login real/notificación/denegación/logout y recuentos; positivos laborales pendientes de activación.
- [x] Documentar arquitectura, trazabilidad HU/AC/AT/H y evidencia de fase 1.
- [x] Fase 1B: DEC-09.01–07 registradas con historial; bloqueo, sesión servidor, MFA, cambio inicial, aprovisionamiento TI (28 API + 6 navegador).
- [x] M1 escritura: crear/editar/importar RPC RRHH con validación e historial (positivo real espera activación).
- [ ] Aprovisionar cuentas empresariales: espera security.activation_evidence aprobada; las académicas quedan preparadas por separado.
- [ ] Activar acceso empresarial: espera resolución SEG-02 y security.activation_evidence; la excepción académica no lo sustituye.
- [x] DEC-01 registrada; M1 completo AC-01/02 (servidor, UI, integración DB 23/23, negativos 86/86).
- [ ] M1 positivos con cuentas reales y navegador: esperan security.activation_evidence.
- [x] DEC-01.04/.05: jefe obligatorio sin ciclos y fecha de retiro (35/35 DB, concurrencia real).
- [x] m1.top_hierarchy_positions aprobada: GER-GRAL y DIRECTOR-SEDE (entorno académico).
- [ ] SEG-02: abierto. Cloud no expone Auth Hooks; hook candidato, casos y plan en docs/SEG-02-ACTIVACION.md; espera plataforma soportada y autorización.
- [x] Manifiesto de 194 identidades y bootstrap TI con doble gate: evidencia+SHA-256 empresarial o excepción académica activa (docs/CUENTAS-INICIALES.md).
- [x] M2–M6 y transversal construidos (migraciones 0010–0012, servidor, pantallas, docs/FASE-2-M2-M6.md); parámetros académicos aprobados 04/12/2026; acceso laboral sigue bloqueado por seguridad.
- [ ] Pruebas integrales finales (unitarias, API/RLS negativas y positivas, navegador, carga 50 concurrentes): por instrucción del usuario, tras construir todo.
- [x] Registrar las 24 autorizaciones académicas del 04/12/2026 con historial (0014).
- [x] Tarea de vencimientos M2 (idempotente, reintentos, pantalla TI) y bandeja de correo retenida (0013).
- [x] Evaluar tarea 07:00 Colombia: pg_cron no disponible; queda deshabilitada con ejecución manual protegida por excepción activa o evidencia empresarial.
- [ ] Correo externo: deshabilitado por decisión expresa; espera dominio/proveedor verificados y nueva autorización.
- [x] Diálogos accesibles, inicio por rol, formularios tipados de decisiones.
- [x] Manual técnico, manual de usuario por rol y plan UAT (sin resultados).
- [x] Alimentación administrativa M2–M6: 980 PDF, 350 vacaciones, 500 novedades, 4 ciclos, 600 evaluaciones/3000 puntajes y 500 avisos segregados.
- [x] Seed M3–M6 completado y alimentado con claves deterministas y procedencia; sin cuentas/firmas/correo.

## Referencia histórica del prototipo (no cumplimiento de la versión real)
# M1–M4 · Criterios recibidos
- [x] M1: ficha, validación configurable, historial e importación local de 100 filas.
- [x] M2: expedientes, versiones, alertas 30/15/7 y 12 escenarios negativos.
- [x] M3: fórmula exacta, solicitudes, reservas, carta y diez escenarios pendientes de validación empresarial.
- [x] M4: catálogos, soportes ficticios, transiciones, duplicidad y auditoría no sensible.
- [x] Integrar trazabilidad y catálogos; verificar pruebas y flujos visibles (36 pruebas automáticas; navegador: historial, 100 filas/reproceso, versiones/descarga, alertas repetidas, aprobación/cancelación, novedades, acceso denegado y recarga).
- [x] Registrar aprobación de DEC-01..DEC-14 por Jair Otero (2026-11-03); conservar ejemplos ilustrativos cuando no hay valores empresariales documentados.

# Continuación M5–M6 y transversal
- [x] M5: ciclos, configuración, cálculo AC-09, privacidad/cierre/reapertura AC-10 e historial.
- [x] M6: fuentes históricas, filtros, indicadores exactos, reportes, AC-11 y exportaciones CSV/XLSX AC-12.
- [x] AT-01..07: simulación de sesiones, permisos, protección, respaldos, rendimiento, defectos/liberación, manuales y UAT.
- [x] Integrar trazabilidad; 77 pruebas automáticas satisfactorias. Navegador: 5 comparaciones M5, 12 comparaciones M6, cierre/reapertura, pesos 99 % rechazados/100 % activados, M4→M6 2/8 h =25 %, CSV/XLSX inspeccionados, Dirección agregada, empleado denegado, quinto fallo bloqueado, respaldo simulado, defecto alto bloquea, manual descargado, recarga y vista móvil sin desbordamiento.
- [ ] Validaciones externas: hoja firmada AC-05, cálculo/validación formal de RR. HH., carga real, infraestructura, capacitación y firmas reales (no sustituibles por aprobación de DEC).
## Configuración académica autorizada 04/12/2026
- [x] Documento íntegro de autorización, memoria y referencia en arquitectura.
- [x] Festivos 2025–2027, jornadas dinámicas, catálogos, anticipos/cancelación y condiciones documentales.
- [x] Conectar configuradores, variante salarial, ampliación anual, jornadas y datos segregados a pantallas autorizadas.
- [x] Recuentos descriptivos y documentación de esta fase; compilación OK, sin aceptación ni pruebas formales.

- [x] Novedades: vínculo privado de soporte y distribución diaria explícita, con invalidación al corregir (0021–0022).

## Activación académica controlada y excepción SEG-02 — 04/12/2026
- [x] Registrar `security.academic_exception` con la autorización literal de Jair Otero; SEG-02 y `security.activation_evidence` permanecen abiertos/pendientes.
- [x] Gate académico revocable y fail-closed en SQL, servidor y UI; solo datos e identidades sintéticas, aviso visible y bloqueo de modo empresarial.
- [x] Conservar DEC-09, roles/alcance y creación exclusiva por TI; preparar manifiesto de 194 cuentas con dos identidades independientes para ALFA-176.
- [x] Adaptar bootstrap y aprovisionamiento masivo TI+AAL2+cambio inicial; credenciales aleatorias, entrega privada de una sola vez y sin texto plano persistido.
- [x] No crear TI sin entrega segura: alta manual del titular y bootstrap autovinculado, sin compartir contraseña; 0 cuentas creadas por el agente.
- [x] Verificar descriptivamente 200 sintéticos/0 reales, 190 activos, 0 perfiles/roles/Auth y 14 subordinados de ALFA-176; sin pruebas formales.
- [x] Evaluar tarea 07:00 Colombia con gate académico; pg_cron ausente, manual autorizada y correo externo deshabilitado.
- [x] Actualizar documentación, manuales y UI; compilación OK y commit de cierre; no publicar.
- [x] Bootstrap TI con correo institucional autorizado exclusivo (huella protegida, solo rol TI, uso único).
- [x] Titular: crear la cuenta TI en Cloud Users, vincularla, TOTP y cambio inicial (completados; no repetir).
- [x] Titular creó las cuentas por lote antes de esta ampliación: 194 perfiles existentes; no recrearlas.

## Preintegración aislada — 06/12/2026
- [x] Acceso GitHub confirmado a PR borrador #1, candidata c1c71cf y base/respaldo 44e41b7; archivo exacto descargado sin cambiar main.
- [x] Dependencias con lockfile congelado, manifiesto de 48 entradas y correcciones dirigidas de TypeScript/SQL preparadas fuera del proyecto activo.
- [ ] Validación real de 0041–0047 en PostgreSQL aislado: no hay una copia de base disponible. El análisis local de sintaxis no acredita ejecución.
- [ ] Respaldo restaurable de base/Auth y Storage: requiere exportación de Cloud y descarga separada de archivos, evidencia de finalización y restauración; el respaldo Git solo protege código.
- [ ] Aplicar 0041–0047 por el mecanismo de migración, regenerar tipos e integrar candidata: bloqueado por los dos puntos anteriores; no fusionar ni publicar.
