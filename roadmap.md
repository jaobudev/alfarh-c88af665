# AlfaRH · Construcción real fase 1
- [x] Normalizar PostgreSQL, datos sintéticos y decisiones nulas; aplicar migraciones.
- [x] Roles administrados, acceso por registro, campos separados y storage privado cerrado.
- [x] Login/sesión/logout reales y sustituir superficies demo por rutas protegidas.
- [x] Clases, repositorios y consultas M1 auditadas con paginación e historial.
- [x] Pruebas: 89 tests (79 históricos +10 nuevos), negativos API con cinco roles, navegador login real/notificación/denegación/logout y recuentos; positivos laborales pendientes de activación.
- [x] Documentar arquitectura, trazabilidad HU/AC/AT/H y evidencia de fase 1.
- [x] Fase 1B: DEC-09.01–07 registradas con historial; bloqueo, sesión servidor, MFA, cambio inicial, aprovisionamiento TI (28 API + 6 navegador).
- [x] M1 escritura: crear/editar/importar RPC RRHH con validación e historial (positivo real espera activación).
- [ ] Aprovisionar cuentas definitivas: espera security.activation_evidence aprobada.
- [ ] Activar acceso laboral: espera security.activation_evidence; ajuste de longitud mínima en Auth administrado no disponible por herramienta.
- [x] DEC-01 registrada; M1 completo AC-01/02 (servidor, UI, integración DB 23/23, negativos 86/86).
- [ ] M1 positivos con cuentas reales y navegador: esperan security.activation_evidence.
- [x] DEC-01.04/.05: jefe obligatorio sin ciclos y fecha de retiro (35/35 DB, concurrencia real).
- [ ] Pendiente sin valor: m1.top_hierarchy_positions (cargos de máxima jerarquía).
- [ ] SEG-02: bloqueo a nivel Auth directo no disponible en la plataforma (mitigado, no cumplido).
- [x] M2–M6 y transversal construidos (migraciones 0010–0012, servidor, pantallas, docs/FASE-2-M2-M6.md); acciones dependientes bloqueadas por decisiones pendientes.
- [ ] Pruebas integrales finales (unitarias, API/RLS negativas y positivas, navegador, carga 50 concurrentes): por instrucción del usuario, tras construir todo.
- [ ] Aprobación individual de parámetros: ver docs/PARAMETROS-PENDIENTES.md.
- [x] Tarea de vencimientos M2 (idempotente, reintentos, pantalla TI) y bandeja de correo retenida (0013).
- [ ] Activar tarea programada: espera m2.alert_calendar/zona/destinatarios aprobados.
- [ ] Activar envío de correo: espera email.sender, canal correo y dominio propio verificado.
- [x] Diálogos accesibles, inicio por rol, formularios tipados de decisiones.
- [x] Manual técnico, manual de usuario por rol y plan UAT (sin resultados).
- [x] Seed M2–M6 preparado (sección M2); no ejecutable hasta activación y decisiones.
- [ ] Seed M3–M6: implementar contra valores aprobados.

## Referencia histórica del prototipo (no cumplimiento de la versión real)
# M1–M4 · Criterios recibidos
- [x] M1: ficha, validación configurable, historial e importación local de 100 filas.
- [x] M2: expedientes, versiones, alertas 30/15/7 y 12 escenarios negativos.
- [x] M3: fórmula exacta, solicitudes, reservas, carta y diez escenarios pendientes de validación empresarial.
- [x] M4: catálogos, soportes ficticios, transiciones, duplicidad y auditoría no sensible.
- [x] Integrar trazabilidad y catálogos; verificar pruebas y flujos visibles (36 pruebas automáticas; navegador: historial, 100 filas/reproceso, versiones/descarga, alertas repetidas, aprobación/cancelación, novedades, acceso denegado y recarga).
- [x] Registrar aprobación de DEC-01..DEC-14 por Jair Otero (2026-11-03); conservar ejemplos ilustrativos cuando no hay valores empresariales documentados.

# Continuación M5–M6 y transversal
- [x] M5: ciclos, configuración, cálculo AC-09, privacidad/cierre/reapertura AC-10 e historial.
- [x] M6: fuentes históricas, filtros, indicadores exactos, reportes, AC-11 y exportaciones CSV/XLSX AC-12.
- [x] AT-01..07: simulación de sesiones, permisos, protección, respaldos, rendimiento, defectos/liberación, manuales y UAT.
- [x] Integrar trazabilidad; 77 pruebas automáticas satisfactorias. Navegador: 5 comparaciones M5, 12 comparaciones M6, cierre/reapertura, pesos 99 % rechazados/100 % activados, M4→M6 2/8 h =25 %, CSV/XLSX inspeccionados, Dirección agregada, empleado denegado, quinto fallo bloqueado, respaldo simulado, defecto alto bloquea, manual descargado, recarga y vista móvil sin desbordamiento.
- [ ] Validaciones externas: hoja firmada AC-05, cálculo/validación formal de RR. HH., carga real, infraestructura, capacitación y firmas reales (no sustituibles por aprobación de DEC).