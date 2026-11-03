# Evidencia del prototipo M5–M6 y transversal

Fecha: 2026-11-03. Datos exclusivamente ficticios y en memoria.

## Verificado
- 77 pruebas automáticas: `src/test/suite.test.ts`, `src/test/hr.test.ts`, `src/test/store.test.tsx`, `src/test/app-routing.test.tsx`.
- AC-09: cinco resultados independientes del ejemplo 40/35/25 y escala 1–5: 1; 5; 3,85; 3,70; 2,10. Diferencia ≤0,01.
- AC-10: edición cerrada bloqueada; reapertura solo RR. HH. con motivo; historial y retiro de publicación después de modificación. Empleado solo propia publicada; evaluador solo asignados.
- AC-11: tres datasets independientes ejecutados a través del mismo selector que usa M6. Doce filas conformes, incluyendo corte, filtro, conteos exactos y denominadores cero.
- AC-12: CSV y XLSX descargados e inspeccionados; filtros y fecha de corte presentes. RR. HH. autorizado; Dirección sin identificadores personales; otros perfiles denegados y auditados.
- Navegador: activación 99 % rechazada y 100 % aceptada; M4 aprobada con 2 horas explícitas / 8 programadas, M6 devuelve 25 %.
- AT: bloqueo al quinto fallo, MFA y expiración probados; RPO/RTO solo escenario; hallazgo alto abierto bloquea liberación; descarga de manuales y plan UAT; ninguna firma ni asistencia real inventada.
- Interfaz móvil 390×844: sin desbordamiento horizontal del documento. Flujos escritorio comprobados con capturas.

## Límites
- La aprobación de DEC-01–DEC-14 por Jair Otero queda registrada; no convierte los parámetros ilustrativos no documentados en política oficial.
- La referencia independiente es sintética y precalculada; no representa una hoja firmada de RR. HH.
- No se ejecutaron carga real de 50 concurrentes, medición P95, TLS productivo, cifrado, respaldos reales, restauración real, capacitación ni firmas UAT.
- Sin backend, persistencia ni protección de API. Los controles son demostrativos y frontend.