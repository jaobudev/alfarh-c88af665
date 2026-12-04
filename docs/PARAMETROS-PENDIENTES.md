# Inventario de parámetros pendientes de aprobación individual
Ninguno tiene valor. Las recomendaciones son solo orientativas, **no vigentes**, y requieren aprobación expresa una a una.

| Clave | Qué bloquea | Estructura | Recomendación (no vigente) |
|---|---|---|---|
| m1.top_hierarchy_positions | Excepción de jefe inmediato | `{position_codes:[]}` | Solo Gerencia General |
| m2.allowed_formats | Carga de documentos | `{extensions:[],mime_types:[]}` | pdf, jpg, png |
| m2.max_file_size | Carga de documentos | `{bytes}` | 10 MB |
| m2.retention | Política de conservación | `{years,scope}` | Según normativa laboral vigente validada por RRHH/jurídica |
| m2.alert_recipients | Alertas | `{roles:[]}` | rrhh, titular |
| m2.alert_timezone | Alertas | `{zone}` | America/Bogota |
| m2.alert_calendar | Job de alertas | `{cron,description}` | Diario 06:17 |
| m2.alert_channels | Canales adicionales | `{channels:[]}` | interno (correo tras dominio) |
| m2.certificate_template | Certificado PDF | `{title,body,signatory}` (placeholders `{nombre}` `{documento}` `{cargo}` `{fecha_ingreso}` `{contrato}`) | Modelo aprobado por RRHH |
| m2.required_documents | Integridad documental M6 | `{catalog_codes:[]}` | Contrato, documento identidad, afiliaciones |
| m3.calendar | Radicar vacaciones | `{workdays:["1".."7"]}` | lunes a viernes |
| m3.holidays | Días hábiles | `{source,year}` | Festivos oficiales de Colombia del año |
| m3.accrual | Reconocimiento/radicación | `{days_per_year,proportional,notes}` | 15 hábiles/año proporcional (referencia del documento; excepciones por validar) |
| m3.advances | Anticipos | `{allowed,max_days}` | No permitidos |
| m3.cancellation | Cancelar aprobadas | `{release,notice_days}` | Liberación total si no ha iniciado |
| m3.letter_template | Carta PDF | `{title,body,signatory}` (`{nombre}` `{desde}` `{hasta}` `{dias}`) | Modelo RRHH |
| m3.permissions_discount | Descuento de permisos | `{discount,rule}` | Sin descuento |
| m4.catalog_rules | Activar tipos y radicar | `{summary}` | Catálogo validado por RRHH |
| m4.overlap_rules | Radicar novedades | `{allow_overlap,summary}` | Sin solapes salvo excepción |
| m5.scale | Activar ciclos | `{min,max,descriptors}` | 1–5 con descriptores |
| m5.weights | Activar ciclos | `{policy}` | Pesos por cargo definidos por RRHH |
| m6.scheduled_hours | Ausentismo | `{hours_per_employee_period,basis}` | Jornada contractual del periodo |
| m6.absence_eligibility | Ausentismo | `{summary}` | Incapacidades y ausencias no justificadas |
| email.sender | Correo | `{from_name,domain}` | Requiere dominio propio verificado |
| security.activation_evidence | Todo acceso laboral | Evidencias reales | — (no se registra desde la app) |

Valores vigentes aprobados (no requieren nueva aprobación): DEC-09.01–07 (seguridad) y DEC-01.01–.05 (M1).

## Cómo se registran (actualización fase de completitud)
Cada decisión tiene un formulario tipado en **Decisiones** (listas, selección múltiple, números, sí/no, plantillas), sin valores precargados. RRHH registra las funcionales y TI las transversales; se exige referencia de evidencia y confirmación explícita, y queda historial. Las decisiones `security.*` (incluida la evidencia de activación) no se registran desde la aplicación.

## Dependencias de las piezas construidas en esta fase
| Pieza | Decisiones que la desbloquean |
|---|---|
| Habilitar tarea de vencimientos | m2.alert_calendar, m2.alert_timezone, m2.alert_recipients |
| Liberar y enviar correo | email.sender, m2.alert_channels (con "correo") + dominio propio verificado |
| Seed M2 | m2.allowed_formats, m2.max_file_size, m2.retention, m2.required_documents |
| Seed M3 | m3.calendar, m3.holidays, m3.accrual, m3.cancellation, m3.letter_template |
| Seed M4 | m4.catalog_rules, m4.overlap_rules |
| Seed M5 | m5.scale, m5.weights |
| Seed M6 (horas) | m6.scheduled_hours, m6.absence_eligibility |
Ningún registro M2–M6 puede poblarse hoy sin depender de una decisión pendiente; además todo el seed espera `security.activation_evidence`.
