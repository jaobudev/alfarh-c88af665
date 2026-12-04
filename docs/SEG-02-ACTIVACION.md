# SEG-02 y preparación de activación — 04/12/2026

**Estado: SEG-02 ABIERTO. `security.activation_evidence` = pending. Ninguna cuenta definitiva creada. Sin riesgo aceptado.**

## 1. Implementación actual revisada
| Control | Estado real |
|---|---|
| `signIn` (servidor) → `auth_login_begin` | Reserva atómica por hash del identificador normalizado (`FOR UPDATE`); 5.º fallo = bloqueo 15 min (DEC-09.02 leída de `business_decisions`); mensaje genérico. |
| `auth_login_finish` | Éxito: reset del contador y alta en `app_sessions` ligada al `session_id` del JWT. |
| `app_sessions` / `app_session_state` | Inactividad 15 min y vida absoluta 8 h desde inicio real; logout revoca. |
| `access_ready()` | Exige sesión de app válida, MFA AAL2 en roles privilegiados, cambio inicial y evidencia de activación aprobada. |
| Auth directo (`/auth/v1/token` con clave publicable) | **No pasa por el contador.** Un atacante puede probar contraseñas sin bloqueo; si acierta obtiene JWT pero **sin** sesión de app ⇒ sin acceso a datos. Este es el hueco SEG-02. |
| Provisioning | Bootstrap TI offline (`scripts/provision-accounts.ts`) + `provisionAccount` TI en app; ambos exigen evidencia aprobada. |

## 2. Capacidades de Lovable Cloud (verificado 04/12/2026)
- La documentación de Lovable no documenta registro de Auth Hooks (Password Verification Attempt) en Cloud; el agente no tiene herramienta para registrarlos. Las opciones de Auth disponibles son: longitud mínima/HIBP/confirmación/límite de correos/proveedores. Ninguna implementa bloqueo por cuenta.
- Los rate limits de Auth son por IP/ventana: **no equivalen** a "5 fallos consecutivos por cuenta".
- Instalar una función SQL **no** activa un hook. No se usaron APIs internas ni privilegios no soportados.
- Conclusión: **no existe soporte nativo accesible**. SEG-02 permanece abierto.

## 3. Artefacto preparado (no aplicado)
`docs/seg02/password-verification-hook.candidate.sql`: contador atómico por `user_id`, umbral/minutos desde la decisión aprobada, rechazo de contraseña correcta durante el bloqueo, intentos durante bloqueo no lo extienden (mitiga DoS), expiración y reset al éxito, mensaje genérico, sin datos sensibles en logs, ejecución solo `supabase_auth_admin`, RLS deny-by-default, desbloqueo administrativo auditado (`service_role`, sin reset automático). Interruptor `seg02_lockout_mode` = `app` por defecto: el hook responde `continue` sin contar hasta el cutover.

**Transición sin doble contador:** al pasar a `hook`, `signIn` debe usar `auth_login_begin` solo como verificación (sin incrementar) para identificadores con cuenta; el hook es la fuente de verdad. Requiere cambio de código posterior, autorizado, en el mismo despliegue que el registro del hook.

**Limitaciones:** bloqueo por cuenta permite a un tercero bloquear a una víctima conocida 15 min (inherente a DEC-09.02); identificadores inexistentes no los ve el hook (el contador app los sigue cubriendo); depende del plan Team/Enterprise o self-hosted.

## 4. Alternativas (sin migrar, contratar ni abrir acceso)
1. **Consulta a soporte de Lovable (texto sugerido):** «¿Lovable Cloud permite registrar un Auth Hook "Password Verification Attempt" (función Postgres) o deshabilitar el endpoint de contraseña directo para que todo login pase por una función de servidor? Proyecto AlfaRH.»
2. **Supabase administrado Team/Enterprise** en proyecto separado: registrar el hook en Authentication → Hooks apuntando a `public.hook_password_verification_attempt`. Requiere contratación (autorización humana).
3. **Self-hosted** en proyecto separado: `GOTRUE_HOOK_PASSWORD_VERIFICATION_ATTEMPT_ENABLED=true` y `..._URI=pg-functions://postgres/public/hook_password_verification_attempt`.
4. Aceptación formal de riesgo residual por RRHH/TI/patrocinador (no realizada; no se asume).

## 5. Casos dirigidos (preparados, NO ejecutados — requieren autorización)
| # | Caso | Esperado |
|---|---|---|
| H1 | 4 fallos + acierto | Acceso; contador a 0 |
| H2 | 5 fallos consecutivos vía Auth directo | 5.º activa bloqueo |
| H3 | Contraseña correcta durante bloqueo | Rechazo genérico |
| H4 | Intentos durante bloqueo | No extienden `locked_until` |
| H5 | Tras 15 min | Acceso con contraseña correcta |
| H6 | 10 intentos concurrentes | Exactamente 1 bloqueo, sin carrera |
| H7 | Modo `app` | Hook no cuenta (sin doble contador) |
| H8 | anon/authenticated ejecutan la función o leen tablas | Denegado |
| H9 | Desbloqueo administrativo | Auditado, con motivo en acta |
| H10 | Mensajes | Idénticos para usuario inexistente/bloqueado/clave errónea |

## 6. Plan secuencial de activación
1. Resolver plataforma (sección 4) y registrar hook de forma soportada → **autorización humana**.
2. Aplicar SQL candidato en ese backend; cutover `app`→`hook` + cambio de `signIn` (autorizado).
3. Ejecutar H1–H10 y AT-01 dirigido → **autorización humana**; guardar evidencia y su SHA-256.
4. Aprobar `security.activation_evidence` con `value.seg02EvidenceSha256` y referencia de evidencia real → **decisión humana** (RRHH/TI).
5. Bootstrap TI offline (`provision-accounts.ts manifest` / `check` / `bootstrap-ti`), entrega privada 0600, borrar tras entrega.
6. TI: primer acceso, MFA TOTP y cambio inicial. Solo entonces `access_ready()` es verdadero para TI (sin círculo: la evidencia se aprueba antes del bootstrap y TI no se necesita para aprobarla).
7. TI crea RRHH, Jefatura, Dirección y 190 empleados desde la app; cada uno MFA (privilegiados) y cambio inicial.
8. Habilitar tarea 07:00 America/Bogotá (12:00 UTC) aprobada.
9. Correo externo sigue deshabilitado.
10. Pruebas integrales — **autorización humana**.

## 7. Riesgo residual actual
Fuerza bruta contra Auth directo sin bloqueo por cuenta; impacto limitado (sin sesión de app no hay datos), pero un acierto revela la contraseña. No hay cuentas, por lo que el riesgo hoy es nulo en la práctica; reaparece al crear cuentas. **No etiquetar como resuelto.**
