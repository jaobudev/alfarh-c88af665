# Autorización individual — Jair Otero, 04/12/2026

## Complemento Beta — recibido 06/12/2026, 04:01 UTC

Autorización literal del titular: «Conservar la funcionalidad, trasladar las reglas generales a Configurar Empresa y aplicar automáticamente según el tipo de vinculación, permitiendo excepciones justificadas por RRHH».

TI administra reglas generales por vínculo sin consultar fichas. RRHH registra excepciones individuales con motivo, evidencia, responsable y vigencia, sin autorizar incumplimientos legales. Se distinguen obligatorio, opcional, no aplica y pendiente; los condicionales no definidos siguen pendientes. La excepción vigente prevalece sobre la regla; se preservan antecedentes y cortes anteriores. Esta autorización no aprueba nuevas obligaciones particulares ni la evidencia de seguridad empresarial.

Estado aplicado: migraciones 0038–0039, 25 reglas iniciales para los cinco vínculos existentes. Identificación y contrato conservan obligatoriedad; EPS, ARL y pensión conservan condiciones pendientes y determinaciones individuales anteriores. Una regla nueva que declare pendiente sustituye el antecedente, sin inferir cumplimiento. Las excepciones registradas prevalecen durante su vigencia; al vencer se retorna a la regla, sin reactivar una excepción anterior. Se conserva responsable, motivo, evidencia y revisión de obligaciones. La creación de versiones y excepciones comienza el día siguiente en Colombia o una fecha posterior, preservando cortes ya transcurridos. No se alteran documentos, estados de solicitudes ni credenciales.

Verificación dirigida: siete comprobaciones TS sobre estados, evidencia, revisión, vigencia y transmisión del corte; cuatro comprobaciones SQL sobre resolución histórica, requisitos aprobados, condiciones pendientes y permisos, sin identidades ficticias de prueba ni afirmaciones MFA fabricadas. Compilación automática correcta. 200 empleados, 194 perfiles, 981 versiones, 351 vacaciones, 501 novedades, 600 evaluaciones y 500 avisos académicos conservados; cero excepciones individuales nuevas. Los formularios autenticados TI/RRHH quedan pendientes de comprobación con sesión QA válida. No se ejecutaron suites integrales ni se publicó; SEG-02 sigue abierto y evidencia empresarial pendiente.

AlfaRH copia, entorno académico. Fuente: instrucción expresa del usuario a las 18:36 UTC del 04/12/2026, conservada en el historial de conversación del proyecto. No es una firma ni un acta fabricada.

Se aprueban exclusivamente las 24 claves siguientes; se conservan decisiones anteriores. En esa autorización de las 18:36 UTC no se aprobó `security.activation_evidence` ni se aceptó el riesgo SEG-02. Una autorización posterior e independiente de las 20:42 UTC registró la excepción académica temporal y revocable documentada en [EXCEPCION-ACADEMICA.md](EXCEPCION-ACADEMICA.md), sin cerrar SEG-02 ni aprobar evidencia empresarial. Publicación, correo externo y contratación siguen desautorizados. No se ejecutan pruebas formales, navegador, carga, UAT ni restauración en esta fase.

El archivo JSON contiguo contiene la representación tipada operativa; condiciones de aplicabilidad no resueltas se mantienen desconocidas y nunca se presumen.

## m1.top_hierarchy_positions
```json
{
  "position_codes": [
    "GER-GRAL",
    "DIRECTOR-SEDE"
  ]
}
```

## m2.allowed_formats
```json
{
  "extensions": [
    "pdf",
    "jpg",
    "jpeg",
    "png"
  ],
  "mime_types": [
    "application/pdf",
    "image/jpeg",
    "image/png"
  ]
}
```

## m2.max_file_size
```json
{
  "bytes": 10485760
}
```

## m2.retention
```json
{
  "years": 10,
  "scope": "Referencia académica; revisión antes de producción",
  "automatic_deletion": false
}
```

## m2.alert_recipients
```json
{
  "roles": [
    "rrhh",
    "titular"
  ]
}
```

## m2.alert_timezone
```json
{
  "zone": "America/Bogota"
}
```

## m2.alert_calendar
```json
{
  "cron": "0 12 * * *",
  "local_time": "07:00",
  "description": "Todos los días a las 07:00 hora de Colombia (12:00 UTC)"
}
```

## m2.alert_channels
```json
{
  "channels": [
    "interno",
    "correo"
  ]
}
```

## m2.certificate_template
```json
{
  "title": "Certificado laboral académico",
  "body": "Alfa S.A.S. certifica que {nombre}, identificado con {tipo_documento} {documento}, tiene vínculo de tipo {contrato}, desempeña el cargo {cargo}, con fecha de ingreso {fecha_ingreso} y estado {estado}.\nReferencia académica. No sustituye verificación empresarial.",
  "signatory": "Recursos Humanos",
  "academic": true,
  "salary_variant": {
    "optional": true,
    "requires_authorization": true,
    "requires_valid_salary": true,
    "body": "Salario autorizado y verificado: {salario} {moneda}."
  }
}
```

## m2.required_documents
```json
{
  "catalog_codes": [
    "IDENTIFICACION",
    "CONTRATO",
    "EPS",
    "ARL"
  ],
  "conditional": [
    {
      "code": "PENSION",
      "condition": "cuando_aplique"
    },
    {
      "code": "EPS",
      "condition": "segun_vinculo"
    },
    {
      "code": "ARL",
      "condition": "segun_vinculo"
    }
  ],
  "contractor_rule": "Soportes aplicables a su vínculo; no asumir prestaciones ni aplicabilidad"
}
```

## m3.calendar
```json
{
  "workdays": [
    "1",
    "2",
    "3",
    "4",
    "5"
  ],
  "exclude_holidays": true
}
```

## m3.holidays
```json
{
  "source": "Colombia, Ley 51 de 1983: festivos nacionales y traslados; Pascua gregoriana",
  "years": [
    2025,
    2026,
    2027
  ],
  "extensible": true
}
```

## m3.accrual
```json
{
  "days_per_year": 15,
  "days_per_complete_month": 1.25,
  "proportional": true,
  "eligible_contract_codes": [
    "INDEFINIDO",
    "FIJO",
    "OBRA_LABOR"
  ],
  "automatic_expiry": false,
  "notes": "Proporcional al tiempo computable; sin asignación automática a contratistas ni aprendices sin regla aplicable; ajustes auditados"
}
```

## m3.advances
```json
{
  "allowed": true,
  "max_days": 5,
  "requires_rrhh_exception": true
}
```

## m3.cancellation
```json
{
  "release": "dias_no_disfrutados",
  "notice_days": 2,
  "notice_business_days": true,
  "requires_exception_if_late": true
}
```

## m3.letter_template
```json
{
  "title": "Carta formal de vacaciones — referencia académica",
  "body": "Señor(a) {nombre}, documento {documento}:\nSu solicitud de vacaciones del {desde} al {hasta}, por {dias} días hábiles, ha sido aprobada el {aprobada}.\nDescargue el PDF para firma manual, carga privada y verificación por Recursos Humanos.",
  "signatory": "Recursos Humanos / titular (firma manual)",
  "academic": true,
  "manual_signature": true,
  "private_upload": true,
  "rrhh_verification": true
}
```

## m3.permissions_discount
```json
{
  "discount": false,
  "rule": "No descontar permisos remunerados; únicamente ajustes excepcionales con fundamento documentado y autorización RRHH",
  "exceptional_adjustments_only": true
}
```

## m4.catalog_rules
```json
{
  "summary": "Catálogo aprobado para entorno académico; soporte cuando corresponda, incapacidades y licencias protegidas",
  "types": [
    {
      "code": "PERMISO_REM",
      "label": "Permiso remunerado",
      "category": "remunerado",
      "protected": false,
      "support": "cuando_corresponda"
    },
    {
      "code": "PERMISO_NO_REM",
      "label": "Permiso no remunerado",
      "category": "no_remunerado",
      "protected": false,
      "support": "cuando_corresponda"
    },
    {
      "code": "INC_GENERAL",
      "label": "Incapacidad por enfermedad general",
      "category": "incapacidad",
      "protected": true,
      "support": "obligatorio"
    },
    {
      "code": "INC_LABORAL",
      "label": "Incapacidad por accidente laboral",
      "category": "incapacidad",
      "protected": true,
      "support": "obligatorio"
    },
    {
      "code": "LIC_MATERNIDAD",
      "label": "Licencia de maternidad",
      "category": "remunerado",
      "protected": true,
      "support": "obligatorio"
    },
    {
      "code": "LIC_PATERNIDAD",
      "label": "Licencia de paternidad",
      "category": "remunerado",
      "protected": true,
      "support": "obligatorio"
    },
    {
      "code": "LIC_LUTO",
      "label": "Licencia por luto",
      "category": "remunerado",
      "protected": true,
      "support": "obligatorio"
    },
    {
      "code": "AUS_JUST",
      "label": "Ausencia justificada",
      "category": "ausencia",
      "protected": false,
      "support": "cuando_corresponda"
    },
    {
      "code": "AUS_INJUST",
      "label": "Ausencia injustificada",
      "category": "ausencia",
      "protected": false,
      "support": "cuando_corresponda"
    }
  ]
}
```

## m4.overlap_rules
```json
{
  "allow_overlap": false,
  "summary": "Bloquear duplicados y solapamientos incompatibles; solo excepciones justificadas, autorizadas y auditadas; no contabilizar horas dos veces",
  "authorized_exceptions": true,
  "deduplicate_hours": true
}
```

## m5.scale
```json
{
  "min": 1,
  "max": 5,
  "descriptors": [
    "Deficiente",
    "Por mejorar",
    "Satisfactorio",
    "Sobresaliente",
    "Excelente"
  ]
}
```

## m5.weights
```json
{
  "weights": [
    {
      "code": "OBJETIVOS",
      "label": "Cumplimiento de objetivos",
      "weight": 30
    },
    {
      "code": "CALIDAD",
      "label": "Calidad del trabajo",
      "weight": 25
    },
    {
      "code": "TECNICOS",
      "label": "Conocimientos técnicos",
      "weight": 20
    },
    {
      "code": "EQUIPO",
      "label": "Trabajo en equipo",
      "weight": 15
    },
    {
      "code": "COMPROMISO",
      "label": "Responsabilidad y compromiso",
      "weight": 10
    }
  ]
}
```

## m6.scheduled_hours
```json
{
  "weekly_hours": 40,
  "daily_hours": 8,
  "workdays": [
    "1",
    "2",
    "3",
    "4",
    "5"
  ],
  "exclude_holidays": true,
  "adjust_employment_dates": true,
  "individual_schedules": true,
  "basis": "Horas reales del periodo, no constante mensual"
}
```

## m6.absence_eligibility
```json
{
  "included_codes": [
    "INC_GENERAL",
    "INC_LABORAL",
    "AUS_JUST",
    "AUS_INJUST",
    "PERMISO_NO_REM"
  ],
  "excluded": [
    "vacaciones",
    "festivos",
    "descansos",
    "licencias_programadas"
  ],
  "separate_license_codes": [
    "LIC_MATERNIDAD",
    "LIC_PATERNIDAD",
    "LIC_LUTO"
  ],
  "scheduled_hours_only": true
}
```

## email.sender
```json
{
  "enabled": false,
  "domain": null,
  "provider": null,
  "reason": "Correo externo deshabilitado hasta disponer de dominio y proveedor verificados; conservar bandeja y avisos internos"
}
```

## Alimentación administrativa autorizada
Se autoriza un seed determinista, idempotente, solo sintético y segregado del acceso laboral. Nunca altera RLS/access_ready, crea identidades Auth o firmas, ni usa endpoints públicos. Metadatos de archivos solo después de carga privada confirmada. Objetivos orientativos: 800–1000 PDF, 350 vacaciones, 500 novedades, 4 ciclos, 600 evaluaciones, 3000 puntajes y 500 avisos, adaptados a integridad y aplicabilidad. Las referencias de autor de seed representan procedencia administrativa, no personas.
