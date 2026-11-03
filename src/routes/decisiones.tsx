import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { useStore } from "@/store/store";
import { DEC_STATES, type DecState } from "@/store/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { decClass } from "@/lib/status";

export const Route = createFileRoute("/decisiones")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Decisiones aprobadas · Alfa S.A.S." },
      { name: "description", content: "Registro administrable de las decisiones empresariales DEC-01 a DEC-14." },
      { property: "og:title", content: "Decisiones aprobadas · Alfa S.A.S." },
      { property: "og:description", content: "Registro DEC-01 a DEC-14 del prototipo de RR. HH." },
    ],
  }),
  component: Decisiones,
});

function Decisiones() {
  const { state, dispatch } = useStore();
  const upd = (code: string, patch: object) => dispatch({ type: "updateDecision", code, patch });
  return (
    <>
      <PageHeader title="Decisiones empresariales" subtitle="DEC-01–DEC-14 aprobadas por Jair Otero el 2026-11-03 para el prototipo. Valores sin documento empresarial siguen ilustrativos; no acredita pruebas ni firmas reales." />
      <div className="grid gap-4 lg:grid-cols-2">
        {state.decisions.map((d) => (
          <div key={d.code} className="rounded-lg border bg-card p-4 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-xs text-primary">{d.code}</div>
                <div className="mt-0.5 text-sm font-medium">{d.topic}</div>
              </div>
              <Select disabled={!['ti','rrhh'].includes(state.role)} value={d.state} onValueChange={(v) => upd(d.code, { state: v as DecState })}>
                <SelectTrigger className={`h-8 w-36 text-xs ${decClass(d.state)}`}><SelectValue /></SelectTrigger>
                <SelectContent>{DEC_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Input disabled={!['ti','rrhh'].includes(state.role)} className="h-8 text-xs" placeholder="Responsable" value={d.owner} onChange={(e) => upd(d.code, { owner: e.target.value })} />
              <Input disabled={!['ti','rrhh'].includes(state.role)} className="h-8 text-xs" placeholder="Valor ilustrativo (demo)" value={d.demoValue} onChange={(e) => upd(d.code, { demoValue: e.target.value })} />
            </div>
            <Textarea disabled={!['ti','rrhh'].includes(state.role)} className="mt-2 min-h-14 text-xs" placeholder="Notas" value={d.notes} onChange={(e) => upd(d.code, { notes: e.target.value })} />
          </div>
        ))}
      </div>
    </>
  );
}
