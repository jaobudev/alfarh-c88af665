# Beta — Bloque de operación desarrollado en GitHub

Base: 44e41b76757bf0c89db2b6899251b11a122b5c30. Cambios en rama independiente, sin migraciones SQL ni modificación directa de datos.
- Filtros de usuarios de sede, área, ciudad, proyecto y fechas, reutilizando companyQuery y ti_users.
- Importación CSV/JSON con plantillas, validación local estricta, vista previa e informe separado de credenciales. La creación/actualización sigue las RPC existentes de TI. Solo nombres de cuentas coincidentes se actualizan mediante opción explícita. No cambia roles, fichas o contraseñas automáticamente. Un resultado de transporte incierto detiene el lote; revisar usuarios antes de repetir.
- Visualización de datos de reportes por sede y porcentajes, gráficos de barras/circular y exportación PNG con periodo/corte. No corrige por sí misma un error del RPC m6_indicators ni implementa métricas nuevas.
- Jornadas particulares trasladadas a ficha de empleado. Ayuda breve en títulos existentes.
- Pruebas focalizadas nuevas del parser y servicio, aún no ejecutadas. Compilación y comprobación autenticada pendientes. No se autoriza publicación, migración o reducción de seguridad.

Pendientes: permisos dinámicos y recuperación real, configuración de sesiones/correo, plantillas versionadas y cargas privadas, calendario de notificaciones, métricas y filtros adicionales de reportes, evaluación programada, resolver UUID históricos por backend, validación por perfiles. No declarar estas funcionalidades terminadas.
