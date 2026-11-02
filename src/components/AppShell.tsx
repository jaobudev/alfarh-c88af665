import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  BarChart3, CalendarDays, ClipboardList, FileText, Gauge, Home, ListChecks,
  Scale, ShieldCheck, Users, Bell, Settings, History, UserCog, AlertTriangle,
} from "lucide-react";
import { useStore } from "@/store/store";
import { ROLES, type RoleId } from "@/store/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NAV = [
  { group: "General", items: [{ to: "/", label: "Inicio", icon: Home }] },
  {
    group: "Módulos",
    items: [
      { to: "/empleados", label: "M1 · Empleados", icon: Users },
      { to: "/documentos", label: "M2 · Documental", icon: FileText },
      { to: "/vacaciones", label: "M3 · Vacaciones", icon: CalendarDays },
      { to: "/novedades", label: "M4 · Novedades", icon: Bell },
      { to: "/desempeno", label: "M5 · Desempeño", icon: Gauge },
      { to: "/reportes", label: "M6 · Reportes", icon: BarChart3 },
    ],
  },
  {
    group: "Plataforma",
    items: [
      { to: "/plataforma/usuarios", label: "Usuarios y perfiles", icon: UserCog },
      { to: "/plataforma/permisos", label: "Permisos", icon: ShieldCheck },
      { to: "/plataforma/auditoria", label: "Auditoría", icon: History },
      { to: "/plataforma/configuracion", label: "Configuración", icon: Settings },
    ],
  },
  {
    group: "Gobierno del proyecto",
    items: [
      { to: "/trazabilidad", label: "Trazabilidad", icon: ListChecks },
      { to: "/decisiones", label: "Decisiones DEC", icon: Scale },
    ],
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <ClipboardList className="h-6 w-6 text-sidebar-primary" />
          <div>
            <div className="font-display text-lg font-semibold leading-tight">Alfa S.A.S.</div>
            <div className="text-xs opacity-70">Gestión de RR. HH.</div>
          </div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider opacity-60">{g.group}</div>
              {g.items.map((it) => (
                <Link
                  key={it.to}
                  to={it.to}
                  activeOptions={{ exact: it.to === "/" }}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-sidebar-accent"
                  activeProps={{ className: "bg-sidebar-accent font-medium text-sidebar-primary" }}
                >
                  <it.icon className="h-4 w-4" />
                  {it.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 bg-warning px-4 py-1.5 text-xs text-warning-foreground">
          <AlertTriangle className="h-3.5 w-3.5" />
          Prototipo de demostración · datos ficticios · sin persistencia (al recargar se restablecen) · seguridad simulada
        </div>
        <header className="flex items-center justify-end gap-3 border-b px-6 py-3">
          <span className="text-sm text-muted-foreground">Rol de demostración</span>
          <Select value={state.role} onValueChange={(v) => dispatch({ type: "setRole", role: v as RoleId })}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </header>
        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function StagePending({ title, stage, stories }: { title: string; stage: number; stories: string[] }) {
  return (
    <>
      <PageHeader title={title} subtitle={`Se construye en la etapa ${stage} del plan.`} />
      <div className="rounded-lg border border-dashed bg-card p-8">
        <p className="text-sm text-muted-foreground">Historias asociadas:</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {stories.map((s) => (
            <span key={s} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">{s}</span>
          ))}
        </div>
      </div>
    </>
  );
}
