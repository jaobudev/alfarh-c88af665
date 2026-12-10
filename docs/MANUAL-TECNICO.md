# AlfaRH · Manual técnico

Estado: **construido, sin pruebas formales**. Ningún apartado acredita aceptación, mediciones ni activación.

## 1. Arquitectura
Monolito modular cliente-servidor (TanStack Start + Lovable Cloud PostgreSQL/Auth/Storage privado).
```text
Navegador (React) ──► Server functions (Zod, sesión de aplicación) ──► RPC SECURITY DEFINER (autorización por rol/alcance) ──► Tablas con RLS sin políticas
                                    └──► Storage privado alfarh-private (solo tras RPC autorizadora)
```
- `src/domain` reglas puras y esquemas; `src/application` casos de uso y contratos; `src/infrastructure/*.server.ts` adaptadores Cloud; `src/lib/*.functions.ts` lista blanca de operaciones; `src/components` presentación.
- Seguridad: login solo por `signIn` (bloqueo 5 fallos/15 min por hash de identificador), sesión en `app_sessions` (15 min inactividad, 8 h absoluta), MFA TOTP para TI/RRHH/Jefatura/Dirección y cambio inicial obligatorio. El acceso exige evidencia empresarial aprobada o la excepción académica íntegra, activa y no revocada; SEG-02 permanece abierto en ambos casos hasta su resolución real.
- Excepción académica: `security.academic_exception` registra la autorización de Jair Otero y su historial. Los gates SQL/servidor exigen datos e identidades sintéticas, bloquean activación empresarial simultánea y permiten revocar acceso/sesiones/tareas. Ver `docs/EXCEPCION-ACADEMICA.md` y `docs/SEG-02-ACTIVACION.md`.

## 2. Modelo de datos (resumen)
| Dominio | Tablas |
|---|---|
| Organización | sites, areas, positions, catalogs |
| M1 | employees, employee_movements (solo anexión), import_batches |
| Identidad | profiles, user_roles, assignments, app_sessions, login_attempts |
| M2 | document_records, document_versions, document_alerts |
| M3 | vacation_requests, vacation_movements, holidays, historial de solicitudes |
| M4 | novelty_types, novelties, datos de salud segregados (solo RRHH) |
| M5 | competencies, evaluation_cycles, pesos, evaluations |
| Transversal | business_decisions, decision_history, audit_events, notifications, exceptions, defects |
| Tareas y correo (0013) | scheduled_jobs, job_runs, email_outbox |

Todas con RLS activo y denegación por defecto; acceso solo vía funciones con `search_path` fijo y `EXECUTE` revocado a PUBLIC/anon.

## 3. Matriz de permisos
| Recurso | TI | RRHH | Jefatura | Empleado | Dirección |
|---|---|---|---|---|---|
| Fichas M1 | — | Completo | Asignados (documento enmascarado) | Propia | Agregados |
| Documentos M2 | — | Completo | "Interno" de asignados | Propios | — |
| Vacaciones M3 | — | Completo y aprobación | Asignados y aprobación | Propias | — |
| Novedades M4 | — | Completo (salud solo RRHH) | Asignados | Propias | — |
| Desempeño M5 | — | Configuración y publicación | Evaluaciones asignadas | Propia publicada | Promedios |
| Reportes M6 | — | Agregados y detalle | — | — | Agregados |
| Usuarios/roles | Sí (no propios) | — | — | — | — |
| Auditoría técnica, tareas, bandeja de correo | Sí (sin contenido laboral) | — | — | — | — |
| Decisiones | Transversales (TR) | Funcionales (M1–M6) | — | — | — |

## 4. Instalación y configuración
1. Las migraciones de `drizzle/migrations` se aplican con la herramienta de migraciones de Lovable (no a mano).
2. Aprovisionamiento de cuentas: bootstrap TI único mediante `scripts/provision-accounts.ts` o alta manual del titular y vinculación administrativa sin compartir contraseña. Las 193 cuentas restantes se crean desde Usuarios por TI con AAL2 y cambio inicial; el manifiesto no contiene secretos y la descarga de credenciales es de una sola vez, sin persistencia de texto plano. Ver `docs/CUENTAS-INICIALES.md`.
3. Parámetros empresariales: pantalla **Decisiones** (formularios tipados, evidencia obligatoria, historial). Ver `docs/PARAMETROS-PENDIENTES.md`.

## 5. Tarea programada de vencimientos (HU-M2-02)
- Registro `scheduled_jobs('m2.expiry_review')`, **deshabilitada**. El núcleo exige las decisiones aprobadas y evidencia empresarial o excepción académica activa. Horario autorizado: 07:00 Colombia / 12:00 UTC; la lectura descriptiva confirmó que `pg_cron` no está disponible, por lo que no hay cron activo.
- `job_run_expiry_core` es idempotente por día local (`UNIQUE(job_code,run_key)`); reintenta solo ejecuciones fallidas/bloqueadas hasta `max_attempts`. La recuperación de días omitidos es implícita: el núcleo genera todo hito 30/15/7 cuya ventana ya comenzó, y `UNIQUE(version_id,milestone)` impide duplicados.
- Programación automática: **no instalada porque el mecanismo no está disponible**. TI puede usar "Ejecutar ahora" con su sesión autorizada; la revocación académica bloquea también esa ejecución en el núcleo.

## 6. Correo (configurable)
- Cada notificación interna encola un mensaje en `email_outbox` (deduplicado por notificación). Estado `retenido`: `email.sender` está aprobado explícitamente como deshabilitado (`enabled=false`, dominio/proveedor nulos). Aprobar una decisión no implica activar el envío.
- El despachador (`src/infrastructure/email-dispatcher.server.ts`) reserva lotes con `FOR UPDATE SKIP LOCKED`, omite direcciones sintéticas/reservadas (`.invalid`, `.test`, `example.*`), registra error truncado sin secretos y aplica reintento exponencial (máx. 5).
- **Proveedor no configurado**: `configuredProvider()` devuelve `null`. Para activarlo se requiere un dominio propio verificado y la configuración de correo de la app de Lovable; ninguna credencial se guarda en código. No se ha activado dominio ni proveedor.

## 7. Respaldo cifrado y restauración aislada (HU-TR-04)
Procedimiento (no ejecutado; RPO ≤24 h / RTO ≤8 h sin medir):
1. Lovable Cloud realiza una copia diaria de la base (hasta ~14 días). Consultar la fecha en Base de datos → Respaldos.
2. Exportación completa: Base de datos → Configuración → Exportar datos (incluye esquema y datos; no incluye archivos de almacenamiento ni secretos). Cifrar el archivo descargado (p. ej. `gpg --symmetric --cipher-algo AES256`) y custodiarlo fuera del proyecto.
3. Archivos privados: descargar desde Almacenamiento y cifrar igual.
4. Restauración aislada: restaurar la exportación en un proyecto PostgreSQL separado, sin tocar producción; reconfigurar Auth; verificar conteos de control (200 empleados; sedes 100/40/35/25; 190 activos).
5. Registrar tiempos reales (inicio/fin) como evidencia AT-04. La restauración "en sitio" desde Respaldos es permanente y revierte esquema: solo con autorización formal.

## 8. Monitoreo (HU-TR-06)
Auditoría técnica (TI): eventos de autenticación, denegaciones, descargas, ediciones, aprobaciones, exportaciones y ejecuciones de tareas, sin contenido clínico. Pantalla **Tareas y correo**: ejecuciones, intentos, errores y estados de la bandeja. Registro de defectos con severidad; liberación bloqueada con críticos/altos abiertos.

## 9. Alimentación sintética administrativa
Autorizada expresamente el 04/12/2026, separada de la activación laboral sin alterar RLS, access_ready ni Auth. `seed_batches` almacena procedencia administrativa, no una persona. Las columnas de procedencia y las tablas academic_* impiden crear evaluadores o destinatarios Auth falsos.

1. Registrar las 24 decisiones con migración e historial (ya aplicado).
2. Confirmar descriptivamente los valores aprobados, población sintética y almacenamiento privado; no ejecutar suites.
3. `python3 scripts/seed/seed_m2_m6.py --upload-private-files`: carga 980 PDF marcados sin validez, usando solo secretos de entorno por conexión administrativa privada, nunca impresos. Sin esa opción no realiza solicitudes.
4. Aplicar `scripts/seed/academic_data.sql` con la herramienta administrativa de datos de Cloud. No psql, no endpoint público, no credenciales guardadas. Primero archivos; luego referencias con hash/tamaño confirmado. Los INSERT de tablas e históricos tienen claves deterministas y no sobrescriben históricos al reprocesar.
5. Registrar recuentos reales. El procedimiento fue ejecutado y alimentó M2–M6: [reporte y límites](CONFIGURACION-ALIMENTACION-2026-12-04.md).

No se siembran firmas, salarios, perfiles ni cuentas; no se ejecuta proceso de correo. Los soportes son administrativos sintéticos, no certificados clínicos. 500 avisos y 600 evaluaciones están segregados de tablas que exigen perfiles.

## 9.1 Parámetros y herramientas RRHH
- Aplicabilidad EPS/ARL/pensión por ficha con evidencia: Documentos.
- Autorización salarial válida con vigencia: Documentos; certificado estándar o variante autorizada, jamás salario inventado.
- Ampliación de festivos: Vacaciones, año 1900–2200; Ley 51/Pascua/traslados. 2025–2027 cargados.
- Jornadas individuales con fechas y días, sin solapamientos: Reportes.
- Novedades de múltiples días: RRHH registra distribución diaria exacta en Novedades (sumatoria igual al total y sin exceder jornadas). Sin distribución, M6 no calcula el indicador; corregir fechas/total la invalida. Desde Novedades también se selecciona la versión privada de soporte, sin copiar identificadores.
- Anticipo: máximo 5 con excepción RRHH; cancelación con 2 días hábiles o excepción. No permisos remunerados descontados automáticamente.
- Pesos: formulario de filas estructuradas; debe coincidir con los 5 pesos aprobados para activar un ciclo.

## 10. Limitaciones
SEG-02 (bloqueo en endpoint directo de Auth) sigue abierto y su riesgo solo fue aceptado temporalmente para datos ficticios. La excepción no aprueba seguridad empresarial ni `security.activation_evidence`. No se crearon cuentas en esta fase por no existir un canal seguro para entregar la contraseña inicial del agente; el alta manual del titular queda preparada. Sin pruebas integrales, carga, respaldo medido ni UAT. Las previews compartidas no se consideran privadas; no se publica.

## Identidad TI académica (04/12/2026)
La cuenta TI inicial es la única identidad no `.invalid` permitida; se valida por huella SHA-256 en `security.academic_exception` con `academic_identity_allowed`. Revocar la excepción o cambiar el correo cierra el acceso.

## DEC-09.05 — MFA por rol
Ver `docs/DEC-09.05-MFA-POR-ROL.md`: funciones `mfa_policy_roles`, `mfa_required`, `mfa_satisfied`, `mfa_step_up_ok`, `security_mfa_policy_view/save`, trigger `mfa_policy_guard`, migración 0049 y reversión desde `security_function_snapshots`.
