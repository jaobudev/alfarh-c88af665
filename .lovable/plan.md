# Prototipo Empresa Alfa S.A.S. — Etapa 0: Diseño previo a la construcción

Prototipo web de RR. HH. (unos 200 trabajadores ficticios). Solo funciona en el navegador: sin backend, sin base de datos, sin localStorage ni sessionStorage. Al recargar, los datos vuelven a su estado inicial.

Nota: los documentos de referencia (Plan de ciclo de vida v1.0 y Complementación técnica v1.0) no se adjuntaron. El texto literal de AC-01..AC-12, AT-01..AT-07, las HU y los casos de prueba se incorporará cuando los compartas. La relación que se propone abajo es **preliminar**.

## 1. Arquitectura

```text
Navegador (SPA React + TypeScript)
 ├─ Capa UI: shadcn/ui + Tailwind + Lucide + Recharts
 ├─ Rutas (TanStack Router, ya incluido en la plantilla)
 ├─ Estado central en memoria (React Context + useReducer)
 │    ├─ semilla de datos ficticios (seed.ts)
 │    ├─ acciones por módulo (reducers)
 │    └─ bitácora de auditoría simulada
 ├─ Servicios simulados: sesión/rol de demostración, alertas internas, "carga" de documentos (solo metadatos)
 └─ Registro de requisitos: trazabilidad + decisiones DEC (datos en memoria)
```
No hay persistencia ni llamadas de red. La seguridad es **simulada** y se indica así en toda la interfaz.

## 2. Componentes
- Shell: barra lateral por módulo, encabezado con selector de rol de demostración y banner fijo "Prototipo — datos ficticios, sin persistencia".
- Comunes: DataTable (filtros, búsqueda, paginación), FormDialog con validación, StatusBadge, KpiCard, ChartCard, ConfirmDialog, EmptyState, PendingDecisionTag (marca un valor como "Pendiente DEC-xx").
- Por módulo: listas, fichas de detalle, formularios y flujos de aprobación.

## 3. Navegación
```text
/                    Inicio (resumen + alertas internas)
/empleados           M1 lista · /empleados/$id ficha
/documentos          M2
/vacaciones          M3 (solicitudes, aprobación, saldos)
/novedades           M4
/desempeno           M5 (ciclos, evaluaciones)
/reportes            M6 (indicadores, gráficos, exportar CSV en el cliente)
/plataforma/usuarios     Transversal: usuarios y perfiles
/plataforma/permisos     Matriz rol × acción (simulada)
/plataforma/auditoria    Bitácora
/plataforma/configuracion Parámetros (marcados como DEC pendientes)
/trazabilidad        Registro de requisitos
/decisiones          Registro DEC-01..DEC-14
```

## 4. Modelo de datos temporal (en memoria)
- Employee: id, documento (ficticio), nombres, cargo, área, fechaIngreso, tipoContrato, jefeId, estado.
- Document: id, employeeId, tipo, nombreArchivo, versión, fechaCarga, vencimiento?, estado.
- VacationRequest: id, employeeId, desde, hasta, días, estado (borrador/solicitada/aprobada/rechazada/cancelada), aprobadorId, observaciones.
- VacationBalance: employeeId, causados, disfrutados, disponibles (cálculo **ilustrativo**, DEC-05).
- Novelty: id, employeeId, tipo, desde, hasta, soporteId?, estado (validación de solapes ilustrativa, DEC-06).
- EvaluationCycle / Evaluation: ciclo, evaluado, evaluador, competencias[], puntajes, resultado (escala ilustrativa, DEC-07).
- User / Role / Permission: usuario de demo ↔ rol ↔ permisos (DEC-02).
- AuditEntry: fecha, usuario, acción, recurso, detalle.
- Alert: tipo, destinatario, mensaje, leída (solo dentro de la app, DEC-04).
- Requirement: código, descripción, módulo, HU, AC/AT, caso de prueba, resultado esperado, estado (6 estados), evidencia, limitación.
- Decision: DEC-xx, tema, estado (pendiente/en revisión/aprobada), responsable, notas, valor ilustrativo usado.

## 5. Matriz de perfiles (propuesta, sujeta a DEC-02)
| Perfil | M1 | M2 | M3 | M4 | M5 | M6 | Plataforma |
|---|---|---|---|---|---|---|---|
| Administrador | CRUD | CRUD | Total | Total | Total | Total | Total |
| Analista RR. HH. | CRUD | CRUD | Gestionar | Gestionar | Gestionar | Ver/Exportar | Ver auditoría |
| Jefe inmediato | Ver su equipo | Ver su equipo | Aprobar su equipo | Aprobar su equipo | Evaluar su equipo | Ver su equipo | — |
| Empleado | Ver propio | Ver/cargar propio | Solicitar | Registrar propio | Autoevaluación | — | — |
| Auditor/Consulta | Ver | Ver | Ver | Ver | Ver | Ver | Ver auditoría |
El cambio de rol es un selector de demostración, no una autenticación real.

## 6. Mapa de módulos e historias
- M1 Empleados: HU-M1-01..03 (registrar, consultar/filtrar, actualizar/inactivar).
- M2 Documental: HU-M2-01..03 (cargar metadatos, consultar/versionar, alertas de vencimiento).
- M3 Vacaciones: HU-M3-01..03 (solicitar, aprobar/rechazar, consultar saldo).
- M4 Novedades: HU-M4-01..03 (registrar, validar solapes, aprobar/consultar).
- M5 Desempeño: HU-M5-01..03 (configurar ciclo, evaluar, consultar resultados).
- M6 Reportes: HU-M6-01..02 (tablero de indicadores, filtrar/exportar).
- Transversal: HU-TR-01..07 (perfiles, permisos, auditoría, configuración, sesión simulada, usabilidad, mensajes de error).
Los títulos de las historias son provisionales hasta recibir la Complementación técnica.

## 7. Matriz de trazabilidad (estructura y ejemplo)
| Req | Módulo | HU | AC/AT | Caso | Estado inicial | Limitación |
|---|---|---|---|---|---|---|
| RQ-M1-01 | M1 | HU-M1-01 | AC-xx | CP-M1-01 | Implementado y demostrable | Sin persistencia |
| RQ-TR-02 | TR | HU-TR-02 | AT-xx | CP-TR-02 | Simulado | Permisos solo en la interfaz |
| RQ-TR-AT | TR | HU-TR-0x | AT (cifrado, respaldos, rendimiento) | — | No verificable sin backend | Requiere infraestructura |
La vista /trazabilidad permite filtrar, cambiar el estado, añadir evidencia y exportar CSV.

## 8. Plan de construcción por etapas
1. Base: sistema de diseño, menú, banner de prototipo, estado central, datos ficticios (unos 200 empleados), selector de rol.
2. Registros de trazabilidad y decisiones (DEC-01..DEC-14).
3. M1 Empleados + auditoría.
4. M2 Documental + alertas internas.
5. M3 Vacaciones + M4 Novedades (flujos de aprobación).
6. M5 Desempeño.
7. M6 Reportes con Recharts + exportación CSV.
8. Plataforma transversal (usuarios, matriz de permisos, configuración).
9. QA: ejecutar los casos de prueba, actualizar estados y evidencias, registrar defectos.

Cada etapa termina con su revisión antes de pasar a la siguiente.

## Detalles técnicos
- La plantilla usa TanStack Router en lugar de React Router: equivale a "React" y no requiere servicios de pago.
- Store: `src/store/` (context + reducer por módulo), con datos semilla generados de forma determinista.
- No se activa Lovable Cloud.
