# Identidades iniciales (sin contraseñas) — 04/12/2026

Estado: **no creadas** (SEG-02 abierto, evidencia pendiente). El manifiesto se genera fuera del repositorio con `scripts/provision-accounts.ts manifest <ruta-privada>` (archivo 0600).

| Identidad | Rol | Vínculo | Ámbito de datos |
|---|---|---|---|
| admin.ti@alfarh.invalid | TI | — | Cuentas/config/auditoría técnica; sin datos laborales |
| rrhh@alfarh.invalid | RRHH | — | Administración funcional completa |
| jefatura@alfarh.invalid | Jefatura | ALFA-176 (raíz sintética de sede, 14 subordinados activos; el equipo más pequeño) | Solo asignados, enmascarado |
| direccion@alfarh.invalid | Dirección | — | Agregados |
| empleado.<codigo>@alfarh.invalid | Empleado | 190 activos | Solo lo propio |

Recuento descriptivo (04/12/2026): 200 empleados, 190 activos, 4 jefes activos con subordinados activos (las 4 raíces de sede), 0 perfiles, 0 roles, 980 archivos privados, 35 decisiones aprobadas.

Observación: la persona ALFA-176 tendría dos identidades (jefatura y empleado). Son cuentas separadas con ámbitos distintos; si se prefiere una sola, requiere decisión (no asumida).

Reglas: solo TI crea cuentas (bootstrap offline único); duplicados bloqueados por email y por rol+código; contraseñas aleatorias ≥ mínimo aprobado, sin reglas de composición añadidas; entrega una vez por archivo privado 0600; sin correo.
