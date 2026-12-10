# AlfaRH · Manual de usuario por rol

Las acciones irreversibles muestran una ventana de confirmación (teclado: Tab para moverse, Enter para confirmar, Esc para cancelar). Si una acción depende de un parámetro sin aprobar, la pantalla muestra un aviso "Acciones bloqueadas hasta aprobación individual".

## Ingreso
1. Ingresa con tu correo `@alfarh.invalid` y contraseña. El formulario de AlfaRH bloquea tras 5 fallos por 15 minutos; el endpoint directo de Auth aún no tiene acreditado ese bloqueo (SEG-02). La excepción académica permite únicamente datos ficticios y muestra el aviso «Entorno académico — datos ficticios — SEG-02 pendiente».
2. Primer ingreso: TI, RRHH, Jefatura y Dirección completan primero TOTP; luego el cambio inicial de contraseña (mínimo 12, sin composición adicional). Empleado realiza cambio inicial, sin MFA obligatorio.
3. La sesión se cierra tras 15 minutos sin actividad o 8 horas desde el ingreso. Usa "Salir" al terminar.

## Empleado
- **Inicio**: estado de acceso, notificaciones y accesos directos.
- **Vacaciones**: consulta el saldo con su desglose; radica o guarda en borrador; descarga la carta aprobada, fírmala a mano y súbela.
- **Documentos**: consulta y descarga tus documentos; solicita tu certificado laboral.
- **Novedades**: radica con los soportes que exige el tipo; consulta el estado.
- **Desempeño**: ve tu resultado cuando esté publicado.

## Jefatura
- Revisa y decide vacaciones y novedades de tu equipo asignado (aprobar requiere confirmación; rechazar requiere motivo).
- Califica las evaluaciones que te asignaron mientras el ciclo esté activo.
- Ve fichas de tu equipo con documento enmascarado.

## RRHH
- **Empleados**: crea, edita, retira (baja lógica con fecha) e importa CSV con vista previa y resultado por fila.
- **Documentos**: carga versiones, administra tipos documentales, consulta alertas 30/15/7.
- **Vacaciones**: movimientos de saldo, festivos, verificación de cartas firmadas.
- **Novedades**: catálogo de tipos, decisiones y correcciones con motivo.
- **Desempeño**: competencias, ciclos, pesos (deben sumar 100 %), activación, cierre, reapertura justificada y publicación.
- **Reportes**: indicadores por periodo y fecha de corte; exportación CSV/XLSX.
- **Decisiones**: registra parámetros funcionales aprobados con su evidencia.

## Dirección
- **Reportes** y **Desempeño** solo con datos agregados. Puede solicitar excepciones justificadas que aprueba otra persona.

## TI
- **Usuarios**: consulta cuentas con búsqueda, filtros y páginas. **Nuevo usuario** permite crear una cuenta individual; **Crear cuentas iniciales** y **Crear usuarios en lote** presentan una selección previa, sin exigir JSON. Descarga las credenciales una sola vez y entrégalas por canal privado. Puedes editar y gestionar otras cuentas, nunca tu propia cuenta ni la TI protegida; los cambios de rol son atómicos, y el restablecimiento conserva MFA y exige cambio inicial. Cada cuenta tiene un solo rol.
- **Seguridad y acceso**: consulta SEG-02 y la excepción académica; su revocación requiere motivo y confirmación.
- **Auditoría**: eventos técnicos y defectos.
- **Tareas y correo**: ejecuta manualmente la revisión de vencimientos y revisa ejecuciones y bandeja. El programador no está disponible en este backend; correo externo deshabilitado.
- **Decisiones**: registra parámetros transversales (p. ej. remitente de correo). Nunca accede al contenido laboral.

## Configuración académica vigente desde 04/12/2026
Las 24 decisiones ya están registradas; no volver a registrarlas como si faltara aprobación. La excepción académica posterior habilita solo el entorno ficticio, sin aprobar evidencia empresarial ni cerrar SEG-02. [Autorización exacta](DECISIONES-APROBADAS-2026-12-04.md) y [excepción académica](EXCEPCION-ACADEMICA.md).

- RRHH puede registrar aplicabilidad EPS/ARL/pensión por vínculo con fundamento, sin asumir derechos de contratistas. Los hechos de las fichas sembradas son ficticios.
- Certificado estándar: PDF académico. Variante salarial: solo si RRHH registró autorización individual, salario válido y vigencia; si faltan datos se bloquea, no se rellena con ejemplos.
- Vacaciones: 15 hábiles/año proporcionales al tiempo computable; aprendizaje/contratistas sin reconocimiento automático. Anticipos hasta 5 días solo con excepción RRHH. Cancelación: 2 días hábiles de antelación o excepción y liberación solo de lo no disfrutado.
- Festivos: 2025–2027 cargados; RRHH puede ampliar por año desde Vacaciones.
- Reportes: 40 horas semanales, 8 diarias de lunes a viernes, menos festivos y fuera del vínculo. Jornadas particulares se registran con fechas. Licencias programadas aparecen como horas separadas, no en ausentismo.
- Históricos académicos y avisos de prueba están marcados sin validez, sin aprobaciones humanas ni evaluadores Auth inventados. No se editan como evaluaciones reales.
- TI: horario de revisión aprobado 07:00 Colombia, pero sin programador disponible; ejecución manual autorizada. Correo explícitamente deshabilitado, bandeja conservada.
- RRHH: las fichas e importaciones nuevas usan código ALFA-/QA- e identificación FICTICIO-. Los documentos nuevos se guardan con nombre FICTICIO- y solo se vinculan a fichas sintéticas. No uses información real.

La cuenta TI ya existe y completó el primer acceso; las otras 193 identidades están preparadas, no creadas. Su alta requiere una acción de TI con MFA y cambio inicial completados. No existen firmas ni salarios sembrados. La verificación autenticada de Usuarios y la compatibilidad del dominio ficticio siguen pendientes; las lecturas descriptivas no acreditan esos flujos.

RRHH: en Novedades puedes vincular una versión privada cargada con propósito Soporte de novedad. Para periodos multidiarios registra las horas reales por fecha; deben coincidir con el total. Si corriges fechas u horas, registra nuevamente la distribución antes de usar indicadores.

## Primer acceso TI
El administrador TI usa el correo institucional autorizado; tras iniciar sesión vincula la cuenta, configura su aplicación TOTP y cambia la contraseña inicial.

## Verificación en dos pasos por rol (TI)
Configurar Empresa → Seguridad y acceso → "Verificación en dos pasos por rol". Si el sistema lo pide, confirma tu código. Marca o desmarca cada perfil, pulsa Guardar política, escribe el motivo y confirma. Fuera del entorno académico TI, RRHH, Jefatura y Dirección quedan bloqueados como obligatorios. Desmarcar no borra factores; los cambios de cuentas, permisos, salarios y esta política seguirán pidiendo el código. El historial está en la misma sección.
