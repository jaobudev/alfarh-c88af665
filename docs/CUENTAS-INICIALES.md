# Identidades académicas iniciales — 04/12/2026

> **Corrección 04/12/2026 21:16 UTC.** Cloud Users rechazó `admin.ti@alfarh.invalid`. Por autorización literal del titular (registrada en el historial protegido de `security.academic_exception`), la única cuenta TI inicial usa su correo institucional exacto. Solo puede vincularse una vez y solo al rol TI; no se acepta el dominio institucional completo ni subdominios. Las otras 193 cuentas siguen siendo `@alfarh.invalid` y se crean por el lote TI; si la API administrativa también rechaza `.invalid`, quedarán pendientes de una alternativa autorizada (no se inventan correos ajenos). Si la cuenta TI cambia de correo, pierde acceso.

**Estado actualizado: 1 cuenta TI existente; 193 identidades restantes preparadas, no creadas.** El titular completó su primer acceso. La excepción académica está activa, SEG-02 sigue abierto y `security.activation_evidence` permanece `pending/null`. No repetir el bootstrap ni modificar la cuenta TI.

## Manifiesto previsto

| Identidad | Cantidad | Rol | Vínculo y alcance |
|---|---:|---|---|
| Correo institucional autorizado del titular (no se repite aquí; huella SHA-256 en la excepción) | 1 | TI | Bootstrap manual único (`admin.ti@alfarh.invalid` ya no es válido); cuentas/configuración/auditoría técnica, sin contenido laboral |
| `rrhh@alfarh.invalid` | 1 | RRHH | Administración funcional |
| `jefatura@alfarh.invalid` | 1 | Jefatura | ALFA-176; conserva 14 subordinados activos |
| `direccion@alfarh.invalid` | 1 | Dirección | Agregados |
| `empleado.<codigo>@alfarh.invalid` | 190 | Empleado | Una por cada ficha activa sintética; solo lo propio |
| **Total** | **194** |  |  |

ALFA-176 tiene autorización expresa para dos cuentas independientes: `jefatura@alfarh.invalid` y `empleado.alfa-176@alfarh.invalid`. Cada cuenta tiene exactamente un rol. La base de datos permite el mismo vínculo de empleado en esas dos cuentas, pero bloquea duplicados del mismo rol+ficha y más de un rol por cuenta.

Todas las contraseñas son temporales, independientes y aleatorias, con cambio inicial obligatorio. TI, RRHH, Jefatura y Dirección exigen MFA TOTP. No hay contraseña fija o común ni recuperación por correo para direcciones `.invalid`.

## Primera cuenta TI: procedimiento seguro sin compartir secretos

La documentación de Lovable no ofrece un archivo privado descargable autenticado exclusivamente para el titular del workspace. Los enlaces compartidos de preview tampoco se consideran privados o vinculados a una identidad. Por eso no se genera una contraseña que después quede inaccesible ni se adjunta en el chat.

1. El titular abre **More → Users → Add user → Create new user** en este proyecto.
2. Usa exactamente el correo institucional autorizado el 04/12/2026 21:16 UTC (el formulario de Cloud rechaza dominios `.invalid`) y una contraseña que él genere localmente, mínimo 12 caracteres y preferiblemente aleatoria de 24 o más. La opción administrativa crea la cuenta confirmada; no se envía correo.
3. La contraseña no se pega en el chat, documentos, tickets ni repositorio. El titular solo confirma que la cuenta fue creada.
4. El titular inicia sesión en la preview mediante el flujo normal de AlfaRH. La pantalla **Vincular el bootstrap TI** solo aparece si la excepción está activa, el correo es exactamente el del manifiesto, la cuenta no tiene rol y no existe otra TI. Al continuar, la identidad se vincula sin leer, cambiar ni imprimir su contraseña.
5. Inmediatamente después, la misma pantalla exige configurar su TOTP real y completar el cambio inicial obligatorio antes de abrir el workspace. No se simula MFA ni se inicia sesión como él.

Como alternativa para un operador que ya tenga su propio entorno administrativo configurado, `scripts/provision-accounts.ts` ofrece:

```text
manifest <ruta-privada/manifest.json>
check <ruta-privada/manifest.json>
bootstrap-ti <ruta-privada/manifest.json> - <ruta-privada/ti-credential.json>
link-ti <ruta-privada/manifest.json> <auth-user-id> -
```

`bootstrap-ti` solo debe ejecutarse cuando el operador puede leer el archivo 0600 resultante por un canal privado verificado. `link-ti` no maneja ninguna contraseña. En modo empresarial, el argumento `-` se sustituye por el archivo real de evidencia SEG-02 y se verifica su SHA-256. Ningún comando se ejecutó en esta fase.

## Las 193 cuentas restantes: acción exclusiva de TI

Después del primer ingreso de TI con AAL2 y cambio inicial:

1. Entra en **Usuarios**. La tabla permite buscar, filtrar y consultar el estado de las cuentas; los errores se muestran con opción de reintento, no como una lista vacía.
2. Selecciona **Crear cuentas iniciales** para RRHH, Jefatura, Dirección y el empleado ALFA-176, o **Crear usuarios en lote** para seleccionar entre las 193 identidades. El servidor comprueba los activos sintéticos y el vínculo de ALFA-176. El JSON queda como opción avanzada, no es necesario importarlo para empezar.
3. Revisa la selección y confirma **Crear o conciliar**. La interfaz procesa una cuenta por llamada con progreso confirmado; las existentes solo se omiten si correo, rol y ficha coinciden exactamente. Nunca se les asigna otra contraseña.
4. Si una cuenta falla, el asistente se detiene sin revertir las cuentas anteriores completadas. Sus credenciales permanecen únicamente en memoria para descargarlas. Un rechazo de `.invalid` no autoriza usar otra dirección. Si hay un fallo de comunicación, consulta y concilia antes de reintentar; no se presume que la cuenta fallida se creó ni se eliminó.
5. Al terminar, selecciona **Descargar una sola vez**. Se genera un JSON privado en el navegador de TI y las contraseñas se eliminan del estado de la pantalla. No se persisten en la base, Storage, registros, repositorio ni correo.
6. Entrega el archivo a los usuarios por un canal privado aprobado y elimínalo después. Cada persona completa su cambio inicial y, cuando corresponda, su propio MFA.

El agente no ejecuta este lote ni recibe las contraseñas. La acción requiere la sesión real de TI, AAL2 y cambio inicial validados por el servidor.

## Revocación

En **Seguridad y acceso**, TI puede revocar la excepción con motivo y confirmación. La operación deshabilita perfiles, revoca sesiones de aplicación, deshabilita trabajos y retiene correo. Conserva datos y cuentas para trazabilidad. Reactivar exige una nueva autorización humana.

## Recuento descriptivo al registrar la excepción

- 200 empleados; 200 sintéticos y 0 no sintéticos.
- 190 activos; ALFA-176 tiene 14 subordinados activos.
- 980 archivos privados.
- 0 usuarios Auth, 0 perfiles y 0 asignaciones de rol.
- 0 trabajos habilitados y 0 mensajes salientes pendientes o en envío.

Estos recuentos son lecturas descriptivas, no pruebas de seguridad ni evidencia AT-01.
