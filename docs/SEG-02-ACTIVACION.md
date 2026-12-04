# SEG-02, excepción académica y activación — 04/12/2026

**SEG-02 ABIERTO. `security.activation_evidence` = pending/null. `security.academic_exception` = aprobada y activa, revocable. Ninguna cuenta creada al cierre de esta fase.**

## 1. Controles existentes que se conservan

| Control | Estado real |
|---|---|
| `signIn` → `auth_login_begin` | Reserva atómica por hash del identificador normalizado; quinto fallo = bloqueo 15 min según DEC-09.02; mensaje genérico. |
| `auth_login_finish` | Éxito: reinicia contador y crea `app_sessions` ligada al `session_id` del JWT. |
| Sesiones | Inactividad 15 min y vida absoluta 8 h desde el inicio real; logout revoca. |
| MFA y cambio inicial | AAL2 obligatorio para TI, RRHH, Jefatura y Dirección antes del cambio inicial y del acceso al workspace. |
| Acceso | Exige perfil habilitado, cambio inicial, sesión válida, MFA cuando corresponda y una vía de activación válida. |
| Registro y contraseñas | Registro público deshabilitado; comprobación HIBP y reautenticación para cambios posteriores activadas; mínimo 12 sin composición adicional. |

Auth directo (`/auth/v1/token` con clave publicable) **no pasa por el contador de la aplicación**. Un atacante puede probar contraseñas sin el bloqueo por cuenta; si acierta obtiene JWT, pero sin sesión de aplicación no accede a datos. El acierto sí revela la contraseña. Este es el riesgo residual aceptado temporalmente por Jair Otero solo para datos ficticios, no una resolución.

## 2. Excepción académica registrada

La autorización literal y sus límites están en [EXCEPCION-ACADEMICA.md](EXCEPCION-ACADEMICA.md). La decisión `security.academic_exception` tiene valor, aprobador humano externo, fecha, evidencia de la autorización e historial. No contiene evidencia de pruebas, firmas ni SHA-256 de SEG-02.

Vigencia: hasta revocación o finalización del entorno académico, sin fecha específica inventada. La revocación:

- marca `revokedAt` y conserva el historial;
- deshabilita perfiles y revoca sesiones de aplicación;
- deshabilita trabajos y cualquier programación compatible;
- retiene correo saliente;
- conserva datos y cuentas para trazabilidad.

Mientras la excepción está activa, la aprobación de `security.activation_evidence` está bloqueada por trigger. Para pasar a modo empresarial se revoca primero la excepción y después se aporta evidencia real.

## 3. Gate fail-closed y alcance sintético

`access_ready()` distingue:

1. **Empresarial:** `security.activation_evidence` aprobada; o
2. **Académica:** excepción íntegra, activa y no revocada, cero empleados no sintéticos, identidad JWT `@alfarh.invalid` y cualquier ficha vinculada sintética.

Los seis controles DEC-09 previos deben estar aprobados en ambos caminos. La excepción no sustituye MFA, cambio inicial, sesiones, roles ni alcance.

Durante la excepción:

- Las fichas nuevas o editadas deben ser sintéticas, con código `ALFA-`/`QA-` e identificación `FICTICIO-`.
- Los registros relacionados solo se vinculan a empleados sintéticos.
- Los catálogos y festivos nuevos se marcan sintéticos y la procedencia existente no puede cambiarse.
- Las cargas privadas nuevas exigen nombre `FICTICIO-` y ficha sintética; la marca no pretende analizar el contenido.
- El alta y la vinculación Auth solo admiten `@alfarh.invalid`.
- Una ficha no sintética cierra el acceso académico.
- El correo externo permanece deshabilitado.

## 4. Hook candidato: todavía no activo

`docs/seg02/password-verification-hook.candidate.sql` continúa sin aplicarse. Instalar una función SQL no equivale a registrar un Auth Hook. Lovable Cloud no documenta el registro necesario y no se activó ningún mecanismo interno no soportado.

El candidato contempla contador atómico por usuario, umbral/minutos desde DEC-09.02, rechazo durante el bloqueo sin extenderlo, expiración, reinicio al éxito, mensaje genérico, permisos mínimos y desbloqueo administrativo. Su interruptor permanece en modo `app`; no hay doble contador.

## 5. Cuentas y entrega segura

Se preparan 194 identidades: 1 TI, 1 RRHH, 1 Jefatura, 1 Dirección y 190 Empleado. ALFA-176 tiene dos cuentas independientes autorizadas. El detalle está en [CUENTAS-INICIALES.md](CUENTAS-INICIALES.md).

No se encontró un canal de Lovable para entregar una contraseña inicial como archivo privado autenticado solo al titular. Las previews compartidas no se afirman privadas. Por tanto:

- El titular crea manualmente la primera cuenta con contraseña propia en **More → Users → Add user → Create new user**.
- En el primer ingreso, el bootstrap restringido al correo TI exacto vincula la cuenta sin compartir esa contraseña; después exige TOTP y cambio inicial.
- Las 193 cuentas restantes las crea TI desde la interfaz protegida con AAL2 y cambio inicial.
- Las credenciales temporales se descargan una sola vez en esa interfaz, sin persistir texto plano y sin exponerlas al agente.

## 6. Tareas y correo

Las decisiones de calendario, zona y destinatarios están aprobadas. El backend no tiene `pg_cron` disponible en la lectura descriptiva de esta fase; por ello no se instaló una programación y `m2.expiry_review` permanece deshabilitada. TI puede ejecutar la revisión manual autorizada; el núcleo vuelve a comprobar la excepción activa o la evidencia empresarial.

`email.sender` sigue aprobado como deshabilitado. La bandeja queda retenida y no se envía correo a direcciones sintéticas.

## 7. Casos dirigidos pendientes — no ejecutados

H1–H10 y AT-01 siguen pendientes de autorización y ejecución posterior:

| # | Caso | Esperado |
|---|---|---|
| H1 | 4 fallos + acierto | Acceso; contador a 0 |
| H2 | 5 fallos consecutivos vía Auth directo | 5.º activa bloqueo |
| H3 | Contraseña correcta durante bloqueo | Rechazo genérico |
| H4 | Intentos durante bloqueo | No extienden `locked_until` |
| H5 | Tras 15 min | Acceso con contraseña correcta |
| H6 | 10 intentos concurrentes | Exactamente 1 bloqueo, sin carrera |
| H7 | Modo `app` | Hook no cuenta; sin doble contador |
| H8 | anon/authenticated ejecutan función o leen tablas | Denegado |
| H9 | Desbloqueo administrativo | Auditado, con motivo en acta |
| H10 | Mensajes | Idénticos para inexistente/bloqueado/clave errónea |

## 8. Riesgo residual

La aceptación es temporal, revocable y limitada a datos ficticios. No elimina la posibilidad de fuerza bruta contra Auth directo ni convierte los límites por IP en bloqueo por cuenta. El riesgo reaparece al crear cuentas y se mantiene visible en login y workspace: **«Entorno académico — datos ficticios — SEG-02 pendiente»**.

## Actualización 04/12/2026 21:16 UTC
El bootstrap TI usa el correo institucional exacto autorizado por el titular (Cloud Users rechaza `.invalid`). Pasos: More → Users → Add user → Create new user con ese correo y una contraseña propia (mín. 12, ideal 24+); entrar en la preview; Vincular el bootstrap TI; configurar TOTP; cambiar contraseña inicial. SEG-02 sigue abierto.
