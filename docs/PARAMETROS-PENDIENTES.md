# Decisiones aprobadas y dependencias pendientes

Actualizado 04/12/2026. Las 24 decisiones nuevas están aprobadas **solo para entorno académico**; las anteriores se conservan. Fuente íntegra: [autorización](DECISIONES-APROBADAS-2026-12-04.md); representación tipada: decisiones-academicas-2026-12-04.json. No volver a pedir su aprobación.

| Clave | Estado vigente |
|---|---|
| m1.top_hierarchy_positions | Aprobada académica; ver valor exacto en autorización |
| m2.allowed_formats | Aprobada académica; ver valor exacto en autorización |
| m2.max_file_size | Aprobada académica; ver valor exacto en autorización |
| m2.retention | Aprobada académica; ver valor exacto en autorización |
| m2.alert_recipients | Aprobada académica; ver valor exacto en autorización |
| m2.alert_timezone | Aprobada académica; ver valor exacto en autorización |
| m2.alert_calendar | Aprobada académica; ver valor exacto en autorización |
| m2.alert_channels | Aprobada académica; ver valor exacto en autorización |
| m2.certificate_template | Aprobada académica; ver valor exacto en autorización |
| m2.required_documents | Aprobada académica; ver valor exacto en autorización |
| m3.calendar | Aprobada académica; ver valor exacto en autorización |
| m3.holidays | Aprobada académica; ver valor exacto en autorización |
| m3.accrual | Aprobada académica; ver valor exacto en autorización |
| m3.advances | Aprobada académica; ver valor exacto en autorización |
| m3.cancellation | Aprobada académica; ver valor exacto en autorización |
| m3.letter_template | Aprobada académica; ver valor exacto en autorización |
| m3.permissions_discount | Aprobada académica; ver valor exacto en autorización |
| m4.catalog_rules | Aprobada académica; ver valor exacto en autorización |
| m4.overlap_rules | Aprobada académica; ver valor exacto en autorización |
| m5.scale | Aprobada académica; ver valor exacto en autorización |
| m5.weights | Aprobada académica; ver valor exacto en autorización |
| m6.scheduled_hours | Aprobada académica; ver valor exacto en autorización |
| m6.absence_eligibility | Aprobada académica; ver valor exacto en autorización |
| email.sender | Aprobada académica; correo externo DESHABILITADO, sin dominio/proveedor |

## Única decisión persistida pendiente
`security.activation_evidence`, con valor nulo. SEG-02 continúa bloqueante; no hay aceptación de riesgo. Las 35 aprobaciones y 1 pendiente son recuentos, no pruebas de seguridad.

## Dependencias que no son nuevas aprobaciones de política
- Programación: horario ya aprobado (07:00 Colombia / 12:00 UTC), sigue deshabilitada hasta evidencia de seguridad.
- Correo: dominio/proveedor verificados y autorización nueva para pasar de enabled=false a true. Recomendación: mantenerlo apagado con población ficticia; **no habilitado**.
- Variante salarial: autorización individual RRHH, salario válido, moneda, vigencia y fundamento. Ningún valor sembrado.
- EPS/ARL/pensión: aplicabilidad individual por vínculo con evidencia; la estructura aprobada no presume derechos ni exclusiones legales.
- Jornadas particulares: hechos individuales documentados; referencia general académica 40 h/semana, 8 h/día.
- Nuevos años de festivos: ampliación anual permitida con algoritmo aprobado; no necesita nueva política ni se inventa calendario de otro país.
- Aceptación, infraestructura, respaldo/restauración, carga y UAT: evidencia real posterior, no sustituida por las 24 aprobaciones.

## Seed
El usuario autorizó alimentación administrativa offline sin activar seguridad. Se alimentaron 980 PDF, 350 vacaciones, 500 novedades, 4 ciclos, 600 evaluaciones/3000 puntajes académicos y 500 avisos segregados, manteniendo 200 fichas. No cuentas ni firmas. Ver [reporte consolidado](CONFIGURACION-ALIMENTACION-2026-12-04.md).
