# Plan y plantilla UAT AlfaRH (sin diligenciar)

**Prerrequisitos**: `security.activation_evidence` aprobada, SEG-02 resuelto o aceptado formalmente, parámetros del módulo aprobados, seed ejecutado, cuentas UAT por rol. **Criterios**: 100 % de casos críticos y ≥95 % del total satisfactorios; 0 defectos críticos/altos abiertos salvo aceptación formal. **Participantes**: RRHH, TI, Jefatura, Empleado, Dirección; asistencia ≥90 % a capacitación.

| ID | Rol | HU / AC-AT | Crítico | Pasos | Resultado esperado | Resultado obtenido | Evidencia | Estado |
|---|---|---|---|---|---|---|---|---|
| UAT-TR-01 | Todos | HU-TR-01 / AT-01 | Sí | 5 fallos de ingreso | Bloqueo 15 min | | | Pendiente |
| UAT-TR-02 | Empleado | HU-TR-02 / AT-02 | Sí | Abrir ficha ajena por URL | Acceso denegado sin fuga | | | Pendiente |
| UAT-M1-01 | RRHH | HU-M1-01 / AC-01 | Sí | Crear ficha con documento duplicado | Rechazo por unicidad | | | Pendiente |
| UAT-M1-02 | RRHH | HU-M1-03 / AC-02 | Sí | Importar 100 filas mixtas y reprocesar | Válidas aceptadas, inválidas por fila, sin duplicar | | | Pendiente |
| UAT-M2-01 | RRHH | HU-M2-01 / AC-03 | Sí | Cargar versión 1 y 2 | Dos versiones conservadas | | | Pendiente |
| UAT-M2-02 | TI | HU-M2-02 / AC-03 | Sí | Ejecutar revisión dos veces el mismo día | Una alerta por versión/hito | | | Pendiente |
| UAT-M2-03 | Jefatura | HU-M2-03 / AC-04 | Sí | Descargar documento confidencial | Denegado y auditado | | | Pendiente |
| UAT-M3-01 | Empleado | HU-M3-02 / AC-05 | Sí | Radicar con saldo suficiente | Radicada, notifica jefatura | | | Pendiente |
| UAT-M3-02 | Jefatura | HU-M3-03 / AC-06 | Sí | Aprobar solicitud que excede saldo | Rechazo por saldo | | | Pendiente |
| UAT-M3-03 | Empleado | HU-M3-02 / AC-05 | No | Descargar carta, firmar y subir | RRHH verifica entrega | | | Pendiente |
| UAT-M4-01 | RRHH | HU-M4-03 / AC-08 | Sí | Radicar duplicado | Bloqueo de duplicidad | | | Pendiente |
| UAT-M5-01 | RRHH | HU-M5-01 / AC-09 | Sí | Pesos 99 % | Rechazo; 100 % aceptado | | | Pendiente |
| UAT-M5-02 | Empleado | HU-M5-03 / AC-10 | Sí | Ver resultado antes de publicar | No visible | | | Pendiente |
| UAT-M6-01 | Dirección | HU-M6-02 / AC-12 | Sí | Exportar detalle | Denegado; agregados permitidos | | | Pendiente |
| UAT-M6-02 | RRHH | HU-M6-01 / AC-11 | Sí | Indicador con denominador cero | "No calculable" | | | Pendiente |
| UAT-TR-06 | TI | HU-TR-06 / AT-06 | No | Revisar auditoría tras descarga y exportación | Eventos sin contenido clínico | | | Pendiente |

Actas, asistencia y firmas RRHH / TI / patrocinador: **no registradas** (no se fabrican).
