import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { useStore } from "@/store/store";
import { REQ_STATES, type ReqState } from "@/store/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { stateClass } from "@/lib/status";

export const Route = createFileRoute("/trazabilidad")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Matriz de trazabilidad · Alfa S.A.S." },
      { name: "description", content: "Registro de requisitos, historias, criterios AC/AT, casos de prueba y estado." },
      { property: "og:title", content: "Matriz de trazabilidad · Alfa S.A.S." },
      { property: "og:description", content: "Registro de requisitos del prototipo de RR. HH." },
    ],
  }),
  component: Trazabilidad,
});

function toCsv(rows: Record<string, string>[]) {
  const keys = Object.keys(rows[0] ?? {});
  const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  return [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k] ?? "")).join(","))].join("\n");
}

function Trazabilidad() {
  const { state, dispatch } = useStore();
  const [q, setQ] = useState("");
  const [mod, setMod] = useState("all");
  const [st, setSt] = useState("all");

  const rows = useMemo(
    () =>
      state.requirements.filter(
        (r) =>
          (mod === "all" || r.module === mod) &&
          (st === "all" || r.state === st) &&
          (q === "" || `${r.code} ${r.description} ${r.story}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [state.requirements, q, mod, st],
  );

  const exportCsv = () => {
    dispatch({ type: 'traceabilityExport', filters: `Módulo ${mod}; estado ${st}; ${rows.length} requisitos` });
    const blob = new Blob(["\ufeff" + toCsv(rows as unknown as Record<string, string>[])], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "trazabilidad-alfa.csv";
    a.click();
  };

  return (
    <>
      <PageHeader title="Matriz de trazabilidad" subtitle="AC-01–AC-12 y AT-01–AT-07 incorporados. DEC aprobadas; pruebas externas y firmas no ejecutadas.">
        <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Exportar CSV</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <Input placeholder="Buscar código, HU o descripción" value={q} onChange={(e) => setQ(e.target.value)} className="w-72" />
        <Select value={mod} onValueChange={setMod}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los módulos</SelectItem>
            {["M1", "M2", "M3", "M4", "M5", "M6", "TR"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={st} onValueChange={setSt}>
          <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            {REQ_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead><TableHead>Descripción</TableHead><TableHead>Mód.</TableHead>
              <TableHead>HU</TableHead><TableHead>AC/AT</TableHead><TableHead>Caso</TableHead>
              <TableHead>Estado</TableHead><TableHead>Evidencia</TableHead><TableHead>Limitación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.code}>
                <TableCell className="whitespace-nowrap font-mono text-xs">{r.code}</TableCell>
                <TableCell className="min-w-56 text-sm">{r.description}</TableCell>
                <TableCell>{r.module}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{r.story}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{r.criterion}</TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs">{r.testCase}</TableCell>
                <TableCell>
                  <Select disabled={!['ti','rrhh'].includes(state.role)} value={r.state} onValueChange={(v) => dispatch({ type: "updateRequirement", code: r.code, patch: { state: v as ReqState } })}>
                    <SelectTrigger className={`h-auto min-h-8 w-60 whitespace-normal text-left text-xs ${stateClass(r.state)}`}><SelectValue /></SelectTrigger>
                    <SelectContent>{REQ_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input disabled={!['ti','rrhh'].includes(state.role)} className="h-8 w-44 text-xs" placeholder="Agregar evidencia" value={r.evidence}
                    onChange={(e) => dispatch({ type: "updateRequirement", code: r.code, patch: { evidence: e.target.value } })} />
                </TableCell>
                <TableCell className="min-w-48 text-xs text-muted-foreground">{r.limitation}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
