# Excepción académica controlada SEG-02 — 04/12/2026

**Estado: excepción registrada y activa; 194 identidades preparadas y 0 cuentas creadas. SEG-02 abierto; activación empresarial pendiente.**

## Autorización real del titular

Jair Otero, titular del proyecto, autorizó el 04/12/2026 a las 20:42 UTC el siguiente texto:

> Autorizo la habilitación controlada del entorno académico de AlfaRH, aceptando temporalmente el riesgo residual de SEG-02 exclusivamente para datos ficticios. Conserva todos los controles de seguridad implementados, registra formalmente la excepción sin declarar resuelto SEG-02, refuerza la autenticación sin costos adicionales, prepara y crea las cuentas mediante un procedimiento seguro. Para ALFA-176 autorizo dos cuentas independientes. Entrega las credenciales de forma segura. No contrates servicios, no migres la base de datos, no publiques ni ejecutes todavía las pruebas integrales.

La decisión separada `security.academic_exception` contiene esta autorización y su historial. El aprobador se registra como **Jair Otero** mediante el UUID técnico externo ya utilizado para decisiones sin cuenta; ese UUID no representa una identidad Auth ni una firma de RRHH, TI o patrocinador.

## Alcance y vigencia

- Exclusivamente entorno académico con datos ficticios e identidades `@alfarh.invalid`.
- Temporal hasta su revocación o la finalización del entorno académico; no se impone una fecha de vencimiento no aprobada.
- Revocable. La revocación deshabilita perfiles, revoca sesiones de aplicación y deshabilita trabajos; no borra los datos sintéticos ni su trazabilidad.
- No autoriza correo externo, publicación, contratación, migración de backend, pruebas integrales ni uso de información real.
- ALFA-176 puede tener dos cuentas independientes: una Jefatura y una Empleado. Cada cuenta tiene un solo rol; no se duplica el mismo rol para la misma ficha.

## Lo que esta excepción no cambia

- **SEG-02 sigue abierto.** Auth directo todavía no tiene acreditado el bloqueo por cuenta al quinto fallo durante 15 minutos.
- `security.activation_evidence` permanece `pending`, con valor y SHA-256 nulos. La excepción no es evidencia empresarial ni una prueba de seguridad.
- Se conservan bloqueo 5/15 en el flujo de la aplicación, mínimo 12, cambio inicial, MFA para TI/RRHH/Jefatura/Dirección, inactividad 15 minutos, vida absoluta 8 horas, sesiones de servidor, RLS, roles y alcances.
- El hook de verificación de contraseña continúa siendo un candidato no aplicado.

## Controles del modo académico

1. El acceso exige una excepción íntegra, activa y no revocada, o evidencia empresarial aprobada; ambos caminos son independientes.
2. Mientras la excepción esté activa, cualquier ficha no sintética cierra el acceso académico. Las nuevas fichas deben ser sintéticas, con código `ALFA-`/`QA-` e identificación `FICTICIO-`.
3. Los registros relacionados solo pueden vincularse a fichas sintéticas. Las nuevas cargas deben usar archivos cuyo nombre comience por `FICTICIO-`; esta marca reduce errores, pero no constituye análisis del contenido.
4. El alta y la vinculación de identidades exigen el dominio reservado `@alfarh.invalid`. El registro público permanece deshabilitado y no se ofrece recuperación por correo para estas direcciones.
5. La aprobación de `security.activation_evidence` está bloqueada mientras la excepción esté activa. Migrar a modo empresarial exige revocar primero la excepción y aportar evidencia real.
6. El correo externo permanece deshabilitado aunque otro parámetro se edite durante la excepción.

## Privacidad del enlace y credenciales

La documentación de Lovable no ofrece un canal de archivos descargables autenticado exclusivamente para el titular del workspace ni una preview privada vinculada a su identidad. Los enlaces compartidos de preview no se consideran privados. AlfaRH mantiene autenticación individual y no se publica.

No se adjuntan contraseñas al chat, documentos, repositorio, registros ni URL. Si no existe un canal seguro, la primera cuenta se crea manualmente por el titular en **More → Users → Add user → Create new user**, con una contraseña generada localmente por él. En su primer ingreso, una pantalla de bootstrap restringida al correo TI exacto la vincula sin compartir esa contraseña; después exige TOTP y cambio inicial. El resto se entrega únicamente dentro de la interfaz TI con AAL2, como descarga de una sola vez y sin persistir texto plano.

## Evidencia y pruebas

Este documento registra únicamente la autorización humana. No acredita pruebas H1–H10, AT-01, MFA de ninguna persona, activación empresarial, firmas, aceptación UAT ni resolución de SEG-02.

## Corrección bootstrap TI — 04/12/2026 21:16 UTC
Autorización literal registrada en `decision_history` (visible solo a TI/RRHH con acceso completo). La excepción guarda `bootstrapTiEmailSha256`, `bootstrapTiRole=ti`, `bootstrapTiSingleUse=true` y conserva `allowedEmailDomain=alfarh.invalid` y la autorización original. El predicado único `academic_identity_allowed(email, rol)` (solo service_role) se usa en signIn, creación de perfil, `provision_identity`, `academic_role_guard`, `access_ready`, `security_status` y `academic_bootstrap_ti` (bloqueo transaccional, correo confirmado, identidad Auth actual, no el JWT). No aprueba `security.activation_evidence` ni cierra SEG-02.
