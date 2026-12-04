# AlfaRH · Fase 2 — Construcción integral M2–M6 y transversal

Estado: **construido, sin pruebas formales**. Por instrucción del usuario (04/12/2026) no se ejecutaron suites por módulo; las pruebas integrales (unitarias, API/RLS, navegador, carga) se realizan al terminar la construcción. Nada de este documento acredita aceptación, infraestructura ni activación.

## Arquitectura
- Dominio: `src/domain/modules.ts` (VacationBalance, WeightedEvaluation, rate/No calculable, transiciones, esquemas de valor de decisiones, plantillas).
- Aplicación: `src/application/module-service.ts` (contratos `ModuleGateway`, `PrivateFileStore`; `ModuleService` valida sesión de aplicación antes de cada caso de uso).
- Infraestructura: `src/infrastructure/module-gateway.server.ts` (RPC con JWT del usuario; almacenamiento privado solo tras autorización en BD).
- Servidor: `src/lib/modules.functions.ts` (lista blanca de operaciones validadas con Zod; el navegador nunca elige una función de BD), `src/lib/modules.server.ts` (PDF con pdf-lib, CSV/XLSX con neutralización de fórmulas).
- Presentación: `src/components/modules/*` y rutas en `src/routes/_authenticated/*`. Navegación por rol; el servidor sigue autorizando todo.

## Migraciones
| Archivo | Contenido |
|---|---|
| 0009_m2_m6_transversal.sql | Vacía (sin efecto; registro accidental conservado) |
| 0010_m2_m6_transversal_schema.sql | Esquema y RPC M2–M6, excepciones, defectos, administración TI, registro de decisiones, 6 decisiones nuevas pendientes |
| 0011_m2_expediente_types.sql | Tipos documentales del expediente separados de tipos de identificación |
| 0012_m3_signed_latest_letter.sql | Vinculación de carta firmada cargada posterior a la generación |
| 0013_jobs_email_outbox.sql | Tarea de vencimientos (deshabilitada), ejecuciones idempotentes con reintentos, bandeja de correo deduplicada y retenida, pantalla TI |

Todas las tablas nuevas: RLS activo sin políticas (denegación por defecto), acceso solo vía funciones `SECURITY DEFINER` con `search_path` fijo, `EXECUTE` revocado a PUBLIC/anon; helpers internos solo `service_role`. Historiales de solo anexión por trigger.

## Comportamiento por módulo
- **M2**: documento → versiones (nombre, MIME, tamaño, SHA-256, estado de carga); clasificación (interno/confidencial/restringido) y propósito; extensiones ejecutables siempre rechazadas; descarga solo tras `m2_authorize_download` (auditada); retiro lógico; alertas 30/15/7 únicas por versión e hito (`UNIQUE(version_id,milestone)`) con notificación interna; certificado laboral PDF real con marca "datos sintéticos" en registros de prueba.
- **M3**: saldo = reconocidos + ajustes − disfrutados − compensados − (reservas − liberaciones). Candado transaccional por empleado, idempotencia por clave, una reserva y una liberación por solicitud (índices únicos), sin autoaprobación, motivo obligatorio, historial, notificaciones, carta PDF, carga firmada y verificación RRHH.
- **M4**: tipos con categoría documentada (remunerado/no remunerado/ausencia/incapacidad), campos y soporte obligatorios configurables, horas explícitas, salud en tabla segregada solo RRHH (referencia y emisor, sin diagnóstico), duplicados y solapes bloqueados salvo excepción aprobada, correcciones con nombres de campo en historial.
- **M5**: competencias, ciclos borrador/activo/cerrado, pesos exactos 100 %, escala copiada de la decisión aprobada al activar, cálculo servidor redondeado a 0,01, cierre, reapertura con justificación ≥20 caracteres, publicación separada; empleado ve solo lo publicado propio; Dirección solo agregados.
- **M6**: población a fecha de corte con filtros sede/área/contrato; rotación = retiros/((plantilla inicio+fin)/2)×100; ausentismo e integridad "No calculable" mientras sus decisiones estén pendientes; exportación CSV/XLSX con hoja de filtros y corte; detalle solo RRHH; exportaciones auditadas.
- **Transversal**: TI administra roles (no los propios) y asignaciones jefatura; auditoría técnica y resumen de seguridad; registro de defectos (aceptación exige referencia); excepciones justificadas aprobadas por otra persona y de un solo uso; registro de decisiones con evidencia (no aplica a `security.*`).

## Respaldo y restauración (HU-TR-04 / AT-04)
Lovable Cloud gestiona la base de datos; esta fase no midió RPO/RTO. Procedimiento verificable propuesto: (1) exportación lógica periódica de tablas de negocio por operador TI fuera de la aplicación; (2) restauración en un entorno aislado y conteo de control (200 empleados, sedes 100/40/35/25); (3) registro de tiempos reales. **Sin evidencia de ejecución: AT-04 no cumplido.**

## Manuales (HU-TR-07 / AT-07)
- Usuario: cada pantalla describe su propósito, estados y bloqueos; las acciones irreversibles piden confirmación.
- Técnico: este documento, `docs/FASE-1.md`, `AGENTS.md`.
- UAT: plantilla en `docs/UAT-PLANTILLA.md`; no hay actas ni asistencia registradas.

## Limitaciones conocidas
- Acceso laboral bloqueado por `security.activation_evidence` pendiente: ningún usuario puede ejecutar aún los casos de uso (comportamiento esperado).
- SEG-02 (bloqueo en endpoint directo de Auth) sigue sin cumplirse.
- Correo: bandeja construida y retenida; sin proveedor ni dominio activos (`email.sender` pendiente).
- Tarea de vencimientos construida y deshabilitada; programación automática no instalada hasta aprobar calendario/zona/destinatarios.
- Confirmaciones del navegador reemplazadas por diálogos accesibles; inicio adaptado por rol; decisiones con formularios tipados.
- Ver `docs/MANUAL-TECNICO.md`, `docs/MANUAL-USUARIO.md` y `docs/UAT-PLANTILLA.md`.

## Actualización prioritaria — configuración académica 04/12/2026
Las referencias anteriores a 24 parámetros pendientes y seed sin autorización describen la fase histórica, no el estado actual. Las migraciones 0014–0022 registran la autorización y consumo operativo. Se alimentó administrativamente M2–M6 sin activar acceso: 980 PDF privados, 350 vacaciones, 500 novedades, 4 ciclos, 600 evaluaciones académicas, 3000 puntajes y 500 avisos segregados; 200 fichas intactas. [Reporte consolidado](CONFIGURACION-ALIMENTACION-2026-12-04.md). Solo security.activation_evidence queda pendiente; SEG-02 bloqueante, correo deshabilitado y cron no instalado. No se realizaron pruebas formales.
