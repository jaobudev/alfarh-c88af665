# DEC-09.05 — MFA configurable por rol (10/12/2026)

Autorización del titular: "Implementar MFA configurable por rol, conservando inicialmente la configuración actual. Conserva las cuentas, contraseñas y factores inscritos. Implementa la configuración desde Seguridad y acceso, revisa la compatibilidad del servidor y PostgreSQL, conserva los demás controles y no publiques ni ejecutes pruebas integrales."

## Estado inicial (sin cambio)
`security.mfa_roles` = `{method:"totp", roles:["ti","rrhh","jefe","direccion"]}`; Empleado no obligatorio. La migración 0049 no modificó este valor, cuentas, roles, contraseñas ni factores (4 factores antes y después).

## Reglas
- `mfa_policy_roles()`: configuración ausente o inválida ⇒ TI, RRHH, Jefatura y Dirección obligatorios (cierre por defecto).
- Fuera de la excepción académica activa, o con `security.activation_evidence` aprobada, esos cuatro se suman siempre (mínimo empresarial). Solo puede flexibilizarse con excepción académica activa y datos ficticios.
- Trigger `mfa_policy_guard` valida forma y mínimo empresarial ante cualquier escritor. `tr_record_decision` sigue rechazando claves `security.*`; no hay otra vía de edición.
- `security_mfa_policy_save`: solo TI con AAL2 explícito en la sesión, motivo ≥10, revisión (concurrencia optimista), historial en `decision_history` y auditoría `security.mfa.update`.
- Obligatorio ≠ factor inscrito: nada borra ni restablece factores. Si Auth exige un challenge a quien tiene factor, desmarcar el rol no lo evita.

## Operaciones
| Siguen la política del rol (`mfa_satisfied()`) | Step-up AAL2 explícito (`mfa_step_up_ok()`) |
|---|---|
| company_settings_view, company_catalog_save, company_relation_save, company_asset_prepare/finish, beta_home_save, beta_permission_matrix, beta_template_save, document_rules_admin, document_exception_save, support_update, security_mfa_policy_view, access_ready (vía mfa_required) | security_mfa_policy_save, beta_permission_set, company_settings_save, compensation_save, document_rule_save, ti_manage_account (cuentas/roles/reset/sesiones), servidor: provisionAccount, provisionBatch, revocación académica y Usuarios (tiGate/authorize exigen `aal==='aal2'`) |

Con la política inicial todos los roles que usan estas operaciones ya requieren AAL2: el comportamiento efectivo no cambió.

## Step-up cuando MFA de inicio es opcional
El panel muestra "Confirmar código": usa el factor TOTP verificado de la cuenta (`challengeAndVerify`) y eleva la sesión a AAL2. Sin factor inscrito no es posible editar la política; por eso TI con factor siempre puede reactivarla.

## Reversión
Las definiciones previas de 17 funciones están en `public.security_function_snapshots` (change_key `dec-09.05-mfa-por-rol`, sin acceso de aplicación). Para revertir: ejecutar cada `definition` en una migración nueva, y opcionalmente `DROP TRIGGER mfa_policy_guard`. Para revertir solo el valor: TI guarda de nuevo los cuatro roles desde el panel (queda historial).

## Limitaciones
- No se probó con sesiones reales ni login (prohibido en esta ejecución); verificación: migración, inspección SQL, recuentos, pruebas unitarias de reglas y build.
- No existe aún pantalla para que un Empleado inscriba un factor voluntario; los factores existentes se conservan.
- SEG-02 abierto, activación pendiente, sin publicación.
