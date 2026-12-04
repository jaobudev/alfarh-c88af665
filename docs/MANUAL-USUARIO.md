# AlfaRH · Manual de usuario por rol

Las acciones irreversibles muestran una ventana de confirmación (teclado: Tab para moverse, Enter para confirmar, Esc para cancelar). Si una acción depende de un parámetro sin aprobar, la pantalla muestra un aviso "Acciones bloqueadas hasta aprobación individual".

## Ingreso
1. Ingresa con tu correo y contraseña. El formulario de AlfaRH bloquea tras 5 fallos por 15 minutos; el endpoint directo de Auth aún no tiene acreditado ese bloqueo (SEG-02), por eso el acceso laboral sigue cerrado.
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
- **Usuarios**: otorga/quita roles (nunca los propios) y asigna jefaturas.
- **Auditoría**: eventos técnicos y defectos.
- **Tareas y correo**: habilita la revisión de vencimientos (solo con parámetros aprobados), ejecuta manualmente, revisa ejecuciones y la bandeja de correo.
- **Decisiones**: registra parámetros transversales (p. ej. remitente de correo). Nunca accede al contenido laboral.

## Configuración académica vigente desde 04/12/2026
Las 24 decisiones ya están registradas; no volver a registrarlas como si faltara aprobación. El acceso sigue cerrado por seguridad, no por esos parámetros. [Autorización exacta](DECISIONES-APROBADAS-2026-12-04.md).

- RRHH puede registrar aplicabilidad EPS/ARL/pensión por vínculo con fundamento, sin asumir derechos de contratistas. Los hechos de las fichas sembradas son ficticios.
- Certificado estándar: PDF académico. Variante salarial: solo si RRHH registró autorización individual, salario válido y vigencia; si faltan datos se bloquea, no se rellena con ejemplos.
- Vacaciones: 15 hábiles/año proporcionales al tiempo computable; aprendizaje/contratistas sin reconocimiento automático. Anticipos hasta 5 días solo con excepción RRHH. Cancelación: 2 días hábiles de antelación o excepción y liberación solo de lo no disfrutado.
- Festivos: 2025–2027 cargados; RRHH puede ampliar por año desde Vacaciones.
- Reportes: 40 horas semanales, 8 diarias de lunes a viernes, menos festivos y fuera del vínculo. Jornadas particulares se registran con fechas. Licencias programadas aparecen como horas separadas, no en ausentismo.
- Históricos académicos y avisos de prueba están marcados sin validez, sin aprobaciones humanas ni evaluadores Auth inventados. No se editan como evaluaciones reales.
- TI: horario de revisión aprobado 07:00 Colombia, deshabilitado hasta evidencia de seguridad; correo explícitamente deshabilitado, bandeja conservada.

No existen cuentas definitivas, firmas ni salarios sembrados. Las pantallas no están aceptadas mediante pruebas en esta fase.

RRHH: en Novedades puedes vincular una versión privada cargada con propósito Soporte de novedad. Para periodos multidiarios registra las horas reales por fecha; deben coincidir con el total. Si corriges fechas u horas, registra nuevamente la distribución antes de usar indicadores.
