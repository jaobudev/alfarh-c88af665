# AlfaRH — entrega verificable de fase 1

Fecha: 4 de diciembre de 2026. Solo esta copia. No publicada. No se modifica el original.

## Resultado
- PostgreSQL normalizado: sedes, áreas, cargos, empleados, campos sensibles separados, movimientos, catálogos, perfiles, roles, permisos, asignaciones, auditoría, decisiones/historial, notificaciones, lotes y bases de M2–M5.
- 200 empleados sintéticos: Bogotá 100, Medellín 40, Cali 35, Barranquilla 25; 190 activos y 10 retirados. Identidad tipo+número única; fechas y estado coherentes. Catálogos de prueba, no políticas empresariales. La distribución de retirados por sede no es una regla empresarial.
- Login email/contraseña administrado; registro público y acceso anónimo deshabilitados. Sin selector de rol ni importaciones del store demo en rutas reales.
- Sesión validada con Auth en entrada protegida y servidor. Logout cancela consultas, limpia caché, cierra sesión y reemplaza navegación. Notificaciones propias persistentes; no correo externo.
- Consultas M1 paginadas y búsqueda nombre/código/documento, ficha e historial mediante RPC auditados; no lecturas directas del maestro ni campos sensibles. TI y Dirección denegados; RRHH, jefatura y empleado sujetos a habilitación y alcance.
- Storage `alfarh-private` privado y cerrado incluso a autenticados. No hay carga/descarga operativa: requiere M2 y decisiones particulares.

## Migraciones aplicadas y versionadas
1. `drizzle/migrations/0000_alfarh_phase1_foundations.sql`: estructura, RLS, seed determinista, decisiones nulas e historial.
2. `0001_alfarh_phase1_secure_use_cases.sql`: funciones seguras y acceso condicionado, perfil automático, aprovisionamiento service-only, consultas/notificaciones auditadas.
3. `0002_alfarh_notification_identity_lifecycle.sql`: retiro de identidad elimina sus notificaciones, no empleados ni auditoría.
4. `0003_alfarh_explicit_readonly_grants.sql`: revocación explícita de privilegios por defecto; sin escritura directa para usuarios/visitantes.

## Arquitectura
Monolito modular TanStack Start: presentación React → `createServerFn` con validación Zod y sesión verificada → servicios/clases → contratos repositorio → adaptadores Cloud → RPC transaccionales PostgreSQL. Código privilegiado nunca importado por presentación. `search_path` fijo, ejecución pública revocada. RLS de denegación por defecto; privilegios mínimos explícitos además de RLS. Campos sensibles separados y sin endpoint habilitado.

Archivos principales: `src/domain/identity.ts`, `src/application/repositories.ts`, `src/application/employee-service.ts`, `src/infrastructure/cloud-repositories.server.ts`, `src/lib/alfarh.functions.ts`, `src/routes/_authenticated/`, `src/components/real/`. Frontend histórico conservado en `src/components/hr/` y `src/store/` exclusivamente como referencia/regresión. No se ofrece en la aplicación final.

## Seguridad y bloqueos honestos
- No existe mecanismo operativo de cinco fallos/bloqueo empresarial todavía. Auth conserva su protección administrada, pero no se declara equivalente a AT-01.
- MFA y expiración requieren valores aprobados, configuración y prueba real. `access_ready` niega acceso laboral mientras faltan decisiones, cambio inicial y habilitación. Incluye condición AAL2 según perfiles, pero no incorpora todavía inscripción/verificación MFA en UI.
- El cálculo preliminar de expiración usa `iat` del token; no satisface por sí solo expiración absoluta de sesión y debe sustituirse cuando se apruebe su semántica. Por ello no se activaron cuentas definitivas.
- No se implementó aún cambio inicial de contraseña ni aprobación/activación en UI. No hay operación pública que pueda activarlas.
- Auditoría real de aprovisionamiento, consulta de cuenta/ficha/lista, denegación de consulta y lectura de notificación; Auth mantiene sus logs administrados. Falta consolidación de login/logout/fallos, intentos directos y monitoreo AT-06.
- No se evaluaron TLS, cifrado en reposo/backup, restauración, RPO/RTO, 50 concurrentes/P95, UAT ni firmas. No certificación ISO/OWASP.
- M1 crear/actualizar/importar 10/100 pendientes; M2–M6 no funcionales en esta fase. Sus esquemas iniciales no representan cumplimiento.
- Permisos persistidos y asignaciones preparados; roles/scope M1 actualmente validados explícitamente en RPC. Falta motor configurable por acción/dato/finalidad y excepciones de Dirección. No se afirma AT-02 completo.

## Evidencia ejecutada
- 89 pruebas automáticas satisfactorias: 79 históricas y 10 nuevas; no confundir resultados históricos con aceptación real.
- Cinco cuentas QA temporales creadas y vinculadas por mecanismo administrativo, login real verificado, retiradas al finalizar. No se conservaron contraseñas ni se enviaron emails.
- 44 comprobaciones de API/navegador: direct reads de maestro/sensibles/historial negados para los cinco roles; consultas RPC sin habilitación denegadas; autoactivación sin cambio de datos; inserción de roles y aprovisionamiento privilegiado negados; notificaciones exclusivamente propias; metadata editable no asigna rol; anónimo y registro público negados. Navegador: login real empleado → notificación marcada y releída → 24 decisiones nulas → denegación M1 → logout → retorno protegido a auth; móvil 390×844 sin desbordamiento, sin errores runtime.
- Las pruebas de lectura M1 positiva (RRHH habilitado, asignados, propio), paginación real con filas e historial leído en UI NO se ejecutaron: exigirían activar seguridad pendiente. No se inventan aprobaciones para hacerlo.
- Durante prueba inicial, PATCH de perfil devolvió 204 sin modificar fila por RLS; se reforzó con revocación explícita, luego se repitieron negativos. Se corrigió una FK que impedía retirar cuentas QA.
- SQL: 200 maestros, 24 decisiones pendientes nulas, 0 perfiles definitivos, 0 tablas públicas sin RLS, 0 funciones públicas ejecutables por anon.
- Linter: seis tablas de módulos futuros sin políticas (cerradas intencionalmente) y siete RPC SECURITY DEFINER autenticadas (intencionales, revisadas por sesión/alcance y privilegios); no se reporta escaneo como certificación.
- Compilación: comprobación automática de la plataforma, no build manual; último resultado antes de documentación `build OK`.

## Parámetros pendientes: aprobación individual, sin valor elegido
| Clave | Aprobación requerida |
|---|---|
| security.lock_duration | Duración de bloqueo después de cinco fallos |
| security.password_policy | Longitud y requisitos de contraseña |
| security.session_lifetime | Duración y semántica de expiración de sesión |
| security.mfa_roles | Perfiles concretos sujetos a MFA |
| security.activation_evidence | Evidencia real de seguridad previa a habilitación, no sustituto de implementación |
| m1.required_fields | Campos adicionales obligatorios |
| m1.contract_types | Contratos empresariales |
| m2.allowed_formats | MIME y extensiones |
| m2.max_file_size | Tamaño máximo |
| m2.retention | Conservación |
| m2.alert_timezone | Zona y calendario |
| m2.alert_recipients | Destinatarios/canales por hito |
| m2.certificate_template | Certificado laboral |
| m3.calendar | Calendario hábil y festivos |
| m3.accrual | Proporcionalidad, reconocidos y excepciones |
| m3.advances | Anticipos y excepciones de saldo |
| m3.cancellation | Cancelación y liberación |
| m3.letter_template | Carta/hoja de validación RRHH |
| m3.permissions_discount | Descuento de permisos |
| m4.catalog_rules | Campos, soportes, catálogo y solapamientos por tipo |
| m5.scale | Escala/descriptores |
| m5.weights | Competencias/ponderaciones por ciclo |
| m6.scheduled_hours | Horas programadas y elegibilidad |
| email.sender | Remitente verificado y canal |

## Credenciales iniciales — procedimiento seguro
No se crearon las 194 cuentas definitivas: faltan política individual de contraseñas, responsable y canal de entrega privado. No existe archivo con contraseñas entregado.

`scripts/provision-accounts.ts` es una herramienta offline para operador autorizado, no un endpoint ni una pantalla pública. Requiere variables administrativas proporcionadas por entorno seguro (no claves en código) y un manifiesto privado con email sintético `@alfarh.invalid`, rol, código empleado o null y nombre. Se detiene antes de crear cuentas si la política no está aprobada. Política de contraseña: objeto aprobado con `minimumLength` y `requiredCharacters`. Reserva archivo de salida exclusivo con permisos 0600 fuera del repositorio, genera secretos criptográficos y registra cada identidad en archivo privado antes de vincular. No imprime contraseñas. Reconciliar manualmente si hay error parcial; no duplicar usuarios ni sobrescribir entrega. Herramienta no ejecutada para cuentas definitivas.

Aprovisionamiento previsto: una cuenta TI, una RRHH, una Jefatura, una Dirección y 190 empleados activos (194 identidades; Jefatura tiene vínculo a empleado, sin reemplazar su cuenta personal). No entregar el archivo entero a empleados: distribuir solo su secreto por canal privado aprobado y exigir cambio inicial cuando el flujo esté implementado. No enviar correo a direcciones ficticias. No abrir acceso hasta implementar/probar bloqueo, MFA, cambio inicial y expiración.

Paso de configuración requerido tras aprobar contraseña: **Más → Usuarios → Configuración de autenticación → Email** para longitud/caracteres, que la herramienta de agente no modifica. La duración de bloqueo y perfiles MFA deben aprobarse individualmente antes de programar su comportamiento.

## Trazabilidad y siguiente etapa
`src/domain/traceability.ts` y `/trazabilidad` contienen HU-M1-01..03 hasta HU-M6-01..02, HU-TR-01..07 con AC/AT correctos y H-01..13. Estado parcial/pendiente, no aprobación automática. Fuente: Project Knowledge actualizado; el DOCX de formulación no estuvo adjunto en esta solicitud, no se declara revisado página a página.

Prioridad siguiente: aprobar individualmente parámetros de seguridad → implementar y verificar bloqueo/expiración/cambio inicial/MFA → aprovisionar y entregar cuentas privadas → pruebas positivas por alcance → completar M1 creación/actualización/importación → M2 y restantes por fases.


## Fase 1B — seguridad (4 dic 2026)
Migración `drizzle/migrations/0004_alfarh_phase1b_security_m1.sql`.
- DEC-09.01–07 registradas como aprobadas (Jair Otero, 04/12/2026) en `business_decisions` + `decision_history`; nuevas claves `security.initial_password_change` y `security.account_creation`. `security.activation_evidence` sigue pendiente; ninguna otra decisión cambió.
- Tablas: `auth_lockouts` (solo servidor, hash SHA-256 del identificador normalizado) y `app_sessions` (lectura propia).
- Login: función de servidor `signIn` → `auth_login_begin` (reserva atómica con bloqueo de fila; 5.º fallo bloquea 15 min) → Auth → `auth_login_finish` registra la sesión con el `session_id` del JWT. Mensaje genérico idéntico para fallo, bloqueo o cuenta inexistente.
- Sesión: `app_session_touch` en cada caso de uso de servidor; inactividad 15 min y vida absoluta 8 h desde el inicio real; la renovación del JWT no la extiende. Logout revoca en servidor. `access_ready` exige sesión registrada vigente, AAL2 según `security.mfa_roles`, cambio inicial y las 7 decisiones de seguridad aprobadas (incluida evidencia de activación).
- MFA TOTP: inscripción/verificación en la pantalla de seguridad; precede al cambio inicial. Cambio inicial: servidor valida política aprobada (12) y AAL2.
- Aprovisionamiento: `provisionAccount` solo TI con sesión lista y AAL2; bloqueado mientras falte la evidencia de activación; contraseña temporal mostrada una vez al operador TI, nunca registrada.
- M1: `m1_upsert_employee` y `m1_import_batch` (≤100 filas, validación por fila, idempotente por clave), trigger de historial `employees_movement` activado. Sin campos de contrato ni obligatorios adicionales.

### Evidencia ejecutada (cuentas QA aisladas, eliminadas al final)
- 28/28 API: 10 intentos concurrentes → exactamente 5 llegan a Auth y 5 bloqueados; contraseña correcta rechazada durante bloqueo; identificador en mayúsculas/espacios comparte bloqueo; cuenta inexistente mismo patrón; bypass Auth directo → sesión no registrada y M1 denegada; RPC de servidor denegadas a usuarios; inserción directa de sesión denegada; TOTP inscrito y AAL2 en la misma sesión; código erróneo rechazado; inactividad 16 min expira y 14 min no; 8 h absolutas expiran pese a token renovado; logout revoca; MFA obligatorio TI/RRHH/Dirección y no empleado; TI sin lectura laboral.
- Navegador 6/6: error genérico, cambio inicial obligatorio, 11 caracteres rechazados en servidor, 12 aceptados, acceso laboral sigue cerrado, logout y redirección protegida.
- 7/7 validaciones M1 (fechas, sede, cargo/área, tipo documento, nombre). 99 pruebas automáticas.

### Limitaciones específicas
- Los fallos hechos directamente contra la API de Auth (sin pasar por `signIn`) no se cuentan para el bloqueo: requiere el hook de verificación de contraseña de Auth, no configurable con las herramientas disponibles. Mitigación verificada: esa sesión no obtiene acceso a datos.
- Longitud mínima 12 en Auth administrado no configurable por herramienta: un usuario podría fijar una contraseña corta vía API directa de Auth; el servidor la exige en el flujo de la app.
- Recuperación de contraseña no habilitada (correos sintéticos no entregables); una sesión de recuperación no tiene sesión registrada y no accede.
- Positivos M1 reales (crear/editar/importar 100 mixtas, historial en UI) no ejecutados: exigen `security.activation_evidence` aprobada; no se aprobó temporalmente para no fabricar evidencia.
- Cuentas definitivas (4 iniciales + empleados activos) NO creadas por la misma razón. Procedimiento: aprobar la evidencia de activación → bootstrap de la cuenta TI con `scripts/provision-accounts.ts` (operador, archivo privado 0600) → TI completa MFA y cambio inicial → TI crea las demás desde la función autorizada; cada contraseña temporal se muestra una sola vez.


## M1 completo tras DEC-01 (2026-12-04)
Migraciones: `0005_m1_dec01_complete.sql`, `0006_m1_history_fields.sql`.
- DEC-01.01/.02/.03 aprobadas por Jair Otero registradas en `business_decisions` y `decision_history`. Nuevas decisiones pendientes sin valor: `m1.termination_date_required`, `m1.manager_required` (la fecha de retiro ya no es obligatoria estructuralmente).
- Catálogos normalizados: 5 contratos aprobados y CC/CE/PA (no sintéticos). `employees.contract_type_id` obligatorio con FK; nombres y apellidos separados. Los 200 sintéticos conservan identidad `PRUEBA` y contrato `TEST`, permitidos solo con `synthetic=true`.
- Casos de uso DB: `m1_upsert_employee`, `m1_retire_employee` (baja lógica), `m1_import_batch` (vista previa/confirmación, idempotente con bloqueo consultivo), `m1_search_employees` (filtros sede/área/estado/contrato, máscara de documento salvo RRHH/titular), `employee_card`, `m1_aggregates` (Dirección/RRHH, solo totales), `m1_catalogs`. Borrado físico y edición del historial bloqueados por trigger.
- Código: `src/domain/employee.ts`, `src/domain/employee-import.ts`, `src/application/*`, `src/infrastructure/cloud-repositories.server.ts`, `src/lib/employees.functions.ts`, `src/components/real/Employees.tsx`, `EmployeeWrite.tsx`.

### Evidencia ejecutada
- `scripts/qa/m1-integration.py`: 23/23 (creación, unicidad código y tipo+número, validación de catálogos y fechas, historial sin número de documento, baja lógica, lote 10 = 7/3, lote 100 = 80/20 con 10 catálogo, 5 duplicados en lote, 5 existentes, reproceso idempotente, seed intacto, limpieza sin residuos).
- `scripts/qa/check-m1-authz.py`: 86/86 negativos (anónimo y cinco roles con acceso no habilitado; núcleos service-only inaccesibles; escritura y borrado directos denegados). Cuentas QA eliminadas.
- Vitest: 129 pruebas (30 nuevas M1).

### Limitaciones
- Las pruebas positivas por rol (RRHH crea vía app, jefatura solo asignados, empleado propio, Dirección agregados) y el flujo en navegador con cuenta real no se ejecutaron: `security.activation_evidence` sigue pendiente y bloquea el acceso laboral. El núcleo se verificó con identidad QA de servicio.
- No se ejecutó prueba de concurrencia simultánea real; la serialización se implementa con bloqueos consultivos y restricciones únicas.


## Cierre M1: DEC-01.04 y DEC-01.05 (2026-12-04)
Migraciones `0007_m1_manager_termination.sql`, `0008_m1_import_manager_in_batch.sql`.
- DEC-01.04/.05 aprobadas con historial. `m1.top_hierarchy_positions` queda pendiente sin valor; `positions.top_hierarchy` existe y ningún cargo está marcado, por lo que hoy toda ficha real exige jefe.
- `employees.manager_employee_id` (FK a employees), sin autojefatura (CHECK) ni ciclos (trigger), serializado con bloqueo consultivo; la jefatura lee subordinados directos además de asignaciones. Historial registra cambios de jefe.
- Seed: estructura QA `qa_hierarchy_root` (solo sintéticos): la ficha activa de menor código por sede es raíz y las demás de esa sede le reportan. Estado, sedes y cantidades sin cambios.
- Fecha de retiro: CHECK `(activo y nula) o (retirado y no nula)`; validación en upsert, baja e importación.
- Corrección del informe anterior: TI no ve ningún dato laboral (ni enmascarado); el titular ve su propio documento completo; jefatura ve documentos enmascarados de sus subordinados; RRHH completo; Dirección solo totales.
- Resultados y bloqueos: `docs/TEST-REPORT-M1.md`.
