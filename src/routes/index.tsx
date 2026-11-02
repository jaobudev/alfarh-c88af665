import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { useStore } from "@/store/store";
import { REQ_STATES } from "@/store/types";
import { stateClass } from "@/lib/status";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inicio · Prototipo RR. HH. Alfa S.A.S." },
      { name: "description", content: "Prototipo funcional de gestión de Recursos Humanos de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Prototipo RR. HH. · Empresa Alfa S.A.S." },
      { property: "og:description", content: "Empleados, documentos, vacaciones, novedades, desempeño y reportes." },
    ],
  }),
  component: Index,
});

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-5 shadow-soft">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Index() {
  const { state } = useStore();
  const active = state.employees.filter((e) => e.status === "Activo").length;
  const pendingDec = state.decisions.filter((d) => d.state !== "Aprobada").length;
  return (
    <>
      <PageHeader title="Panel del prototipo" subtitle="Empresa Alfa S.A.S. · Automatización y gestión de procesos de Recursos Humanos" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Empleados ficticios" value={state.employees.length} hint={`${active} activos`} />
        <Kpi label="Requisitos" value={state.requirements.length} hint="24 HU + 7 AT" />
        <Kpi label="Decisiones abiertas" value={pendingDec} hint="de 14" />
        <Kpi label="Eventos de auditoría" value={state.audit.length} hint="solo en esta sesión" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Estado de requisitos</h2>
          <ul className="mt-4 space-y-2">
            {REQ_STATES.map((s) => (
              <li key={s} className="flex items-center justify-between gap-3">
                <span className={`rounded-md border px-2 py-0.5 text-xs ${stateClass(s)}`}>{s}</span>
                <span className="font-mono text-sm">{state.requirements.filter((r) => r.state === s).length}</span>
              </li>
            ))}
          </ul>
          <Link to="/trazabilidad" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Ver matriz →</Link>
        </section>
        <section className="rounded-lg border bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Avance por etapas</h2>
          <ol className="mt-4 space-y-2 text-sm">
            {["Base y sistema de diseño", "Trazabilidad y decisiones", "M1 Empleados", "M2 Documental", "M3 Vacaciones y M4 Novedades", "M5 Desempeño", "M6 Reportes", "Plataforma transversal", "QA"].map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${i < 2 ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{i + 1}</span>
                <span className={i < 2 ? "font-medium" : "text-muted-foreground"}>{s}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
