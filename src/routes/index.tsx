import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CalendarDays, CheckCircle2, ClipboardCheck, FileWarning, Hourglass, Inbox, Users, Bell } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { useStore } from "@/store/store";
import { ROLES } from "@/store/types";
import { canAccess } from "@/store/access";
import { dashboardMetrics } from "@/store/selectors";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Tablero · Prototipo RR. HH. Alfa S.A.S." },
      { name: "description", content: "Tablero del prototipo funcional de gestión de Recursos Humanos de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Prototipo RR. HH. · Empresa Alfa S.A.S." },
      { property: "og:description", content: "Empleados, documentos, vacaciones, novedades, desempeño y reportes." },
    ],
  }),
  component: Index,
});

function Kpi({ label, value, icon, tone = "primary", to }: { label: string; value: number; icon: ReactNode; tone?: "primary" | "approved" | "pending"; to?: string | undefined }) {
  const toneCls = { primary: "bg-accent text-primary", approved: "bg-approved/12 text-approved", pending: "bg-pending/15 text-pending" }[tone];
  const body = (
    <div className="flex items-center gap-4 rounded-lg border bg-card p-4 shadow-soft transition-shadow hover:shadow-md">
      <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${toneCls}`}>{icon}</div>
      <div>
        <div className="font-display text-2xl font-semibold text-institutional">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

function Index() {
  const { state } = useStore();
  const role = ROLES.find((r) => r.id === state.role)!;
  const m = dashboardMetrics(state);
  const link = (to: string) => (canAccess(state.role, to) ? to : undefined);
  const showOps = state.role !== "ti";
  const scopeLabel = { rrhh: "toda la organización", jefe: "su equipo asignado", empleado: "sus propios registros", direccion: "indicadores agregados", ti: "información técnica" }[state.role];
  const activity = state.audit.slice(0, 8);

  return (
    <>
      <PageHeader title="Tablero" subtitle={`${role.label} · Datos de ${scopeLabel} (ficticios)`} />
      {showOps ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Total de empleados" value={m.total} icon={<Users className="h-5 w-5" />} to={link("/empleados")} />
          <Kpi label="Empleados activos" value={m.active} tone="approved" icon={<CheckCircle2 className="h-5 w-5" />} to={link("/empleados")} />
          <Kpi label="Solicitudes pendientes" value={m.pendingRequests} tone="pending" icon={<Inbox className="h-5 w-5" />} />
          <Kpi label="Vacaciones pendientes" value={m.vac} tone="pending" icon={<CalendarDays className="h-5 w-5" />} to={link("/vacaciones")} />
          <Kpi label="Novedades pendientes" value={m.nov} tone="pending" icon={<Bell className="h-5 w-5" />} to={link("/novedades")} />
          <Kpi label="Documentos por vencer (30 días)" value={m.docs} tone="pending" icon={<FileWarning className="h-5 w-5" />} to={link("/documentos")} />
          <Kpi label="Evaluaciones pendientes" value={m.evals} tone="pending" icon={<ClipboardCheck className="h-5 w-5" />} to={link("/desempeno")} />
          <Kpi label="Decisiones DEC abiertas" value={state.decisions.filter((d) => d.state !== "Aprobada").length} icon={<Hourglass className="h-5 w-5" />} to="/decisiones" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi label="Cuentas de demostración" value={ROLES.length} icon={<Users className="h-5 w-5" />} to="/plataforma/usuarios" />
          <Kpi label="Eventos en bitácora" value={state.audit.length} icon={<ClipboardCheck className="h-5 w-5" />} to="/plataforma/auditoria" />
          <Kpi label="Parámetros técnicos pendientes" value={state.decisions.filter((d) => ["DEC-09", "DEC-10", "DEC-11", "DEC-12"].includes(d.code) && d.state !== "Aprobada").length} tone="pending" icon={<Hourglass className="h-5 w-5" />} to="/plataforma/configuracion" />
        </div>
      )}
      <section className="mt-8 rounded-lg border bg-card shadow-soft">
        <h2 className="border-b px-5 py-3 font-display text-base font-semibold text-institutional">Actividades recientes</h2>
        <ul>
          {activity.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-5 py-2.5 text-sm last:border-0">
              <span className="font-mono text-xs text-muted-foreground">{a.at.slice(0, 16).replace("T", " ")}</span>
              <span className="font-medium">{a.action}</span>
              <span className="text-muted-foreground">{a.resource} · {a.detail}</span>
              <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">{ROLES.find((r) => r.id === a.role)?.label}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
