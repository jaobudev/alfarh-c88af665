# Incidente 04/12/2026 — cambio inicial de contraseña TI

## Causa raíz
`changeInitialPassword` actualizaba la contraseña en Auth (éxito) y después llamaba con service_role a
`complete_initial_password_change`, que exige `auth.uid() = _user_id`. Con service_role `auth.uid()` es NULL,
así que la función siempre fallaba: la contraseña quedaba cambiada y `must_change_password` seguía en true.
Los registros de Auth muestran 4 actualizaciones administrativas exitosas (21:29–21:33 UTC); la sesión quedó
revocada y los dos inicios posteriores fallaron por credenciales inválidas. La UI mostraba un error genérico.

## Corrección (migración 0027 + servidor)
- Nueva `finalize_initial_password_change(_user_id,_session_id)`, solo service_role: exige sesión de aplicación
  no revocada del mismo usuario (session_id del JWT validado por middleware), perfil habilitado y cambio
  pendiente; idempotente (`already_done`), auditada. La función anterior queda DEPRECATED.
- El servidor sigue exigiendo sesión válida, AAL2, cambio pendiente y política aprobada antes de Auth.
- Errores diferenciados por etapa (`precheck`, `auth`, `finalize`) y logs saneados (solo código/etapa).
- Tras éxito o fallo parcial se cierra la sesión y se exige entrar con la nueva contraseña. La marca nunca se
  despeja por declaración: si el registro falla, se repite el cambio tras login + TOTP reales.

## Estado de la cuenta
Contraseña vigente = la última que se escribió en el intento de las 21:33 UTC. `must_change_password` sigue true
(correcto). TOTP intacto. Lockout: 2 fallos, no bloqueada (bloqueo al 5.º fallo, 15 min).

## Procedimiento único de recuperación (titular)
1. Iniciar sesión con la ÚLTIMA contraseña nueva que escribió (no la original). Máx. 2 intentos para no acercarse al bloqueo.
2. Si falla: Cloud → More → Users → seleccionar la cuenta → restablecer contraseña / establecer una nueva, y entrar con ella.
3. Ingresar el código TOTP.
4. Cambiar la contraseña inicial (debe ser distinta de la actual). Se cierra la sesión.
5. Entrar con la nueva contraseña + TOTP: debe abrir el espacio de trabajo sin pedir cambio.
