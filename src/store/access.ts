import type { RoleId } from "./types";

// Demo access matrix (proposal subject to DEC-02). Enforced only in the UI.
export const DEMO_TODAY = "2026-11-02";

export const ROUTE_ACCESS: Record<string, RoleId[]> = {
  "/": ["ti", "rrhh", "jefe", "empleado", "direccion"],
  "/empleados": ["rrhh", "jefe", "empleado"],
  "/documentos": ["rrhh", "jefe", "empleado"],
  "/vacaciones": ["rrhh", "jefe", "empleado"],
  "/novedades": ["rrhh", "jefe", "empleado"],
  "/desempeno": ["rrhh", "jefe", "empleado"],
  "/reportes": ["rrhh", "direccion"],
  "/plataforma/usuarios": ["ti"],
  "/plataforma/permisos": ["ti"],
  "/plataforma/catalogos": ["ti", "rrhh"],
  "/plataforma/auditoria": ["ti"],
  "/plataforma/configuracion": ["ti"],
  "/trazabilidad": ["ti", "rrhh", "jefe", "empleado", "direccion"],
  "/decisiones": ["ti", "rrhh", "jefe", "empleado", "direccion"],
};

/** Longest registered prefix decides; unknown paths are allowed (404 handles them). */
export function canAccess(role: RoleId, pathname: string): boolean {
  const key = Object.keys(ROUTE_ACCESS)
    .filter((k) => (k === "/" ? pathname === "/" : pathname === k || pathname.startsWith(k + "/")))
    .sort((a, b) => b.length - a.length)[0];
  return key ? (ROUTE_ACCESS[key] ?? []).includes(role) : true;
}

export const DEMO_USERS: Record<RoleId, { name: string; employeeId: string | null }> = {
  ti: { name: "Usuario TI (demo)", employeeId: null },
  rrhh: { name: "Analista RR. HH. (demo)", employeeId: "E010" },
  jefe: { name: "Jefe de Operaciones (demo)", employeeId: "E001" },
  empleado: { name: "Empleado (demo)", employeeId: "E012" },
  direccion: { name: "Dirección (demo)", employeeId: null },
};
