# Informe de pruebas M1 y seguridad directa — 2026-12-04

Evidencia nueva (no histórica). Todas las ejecuciones usan filas `QA-` sintéticas o cuentas QA temporales, eliminadas al final.

| Suite | Resultado | Alcance |
|---|---|---|
| Vitest (`bunx vitest run`) | 132/132 | Dominio M1 (DEC-01.01–.05), política por rol, CSV flexible, regresión histórica |
| `scripts/qa/m1-integration.py` | 35/35 | Núcleo DB: alta, unicidad, catálogos, fechas, historial, jefe obligatorio, autojefatura, ciclos, baja con fecha, lotes 10 (7/3) y 100 (80/20), jefe dentro del lote, idempotencia, concurrencia real (6 lotes simultáneos → 40 sin duplicados; 8 altas simultáneas del mismo código → 1), seed intacto, limpieza |
| `scripts/qa/check-m1-authz.py` | 86/86 | Negativos: anónimo y 5 roles sin acceso habilitado; núcleos service-only inaccesibles; escrituras/borrados directos denegados |
| `scripts/qa/check-auth-direct.py` | ver abajo | Qué aplica Auth administrado al llamarlo directamente |

## SEG-01 / SEG-02 (endpoint directo de Auth)
- SEG-01 VERIFICADO: Auth rechaza 11 caracteres (`weak_password`) y acepta 12 minúsculas sin composición al cambiar contraseña directamente. Auth exige además la contraseña actual (`current_password_required`).
- SEG-02 NO CUMPLIDO A NIVEL AUTH: seis fallos consecutivos por `/token` devuelven 400 y el séptimo intento correcto inicia sesión. La documentación de Lovable Cloud no ofrece un hook de intento de contraseña ni un ajuste de bloqueo; no se intentaron cambios no soportados. Mitigación verificada (no equivale a bloqueo): el token directo no obtiene sesión de aplicación y no recibe datos laborales; el login de la app sí bloquea al quinto fallo por 15 minutos.

## No ejecutado (bloqueado)
- Positivos M1 por rol con cuenta real y flujo de navegador autenticado: `security.activation_evidence` pendiente impide acceso laboral; no existe un entorno QA aislado con las mismas migraciones disponible sin activar seguridad en la BD real. AC-01/AC-02 no se marcan aceptados.
