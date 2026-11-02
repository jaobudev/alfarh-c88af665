import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/auditoria")({
  head: () => ({
    meta: [
      { title: "Auditoría · Alfa S.A.S." },
      { name: "description", content: "Auditoría — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Auditoría · Alfa S.A.S." },
      { property: "og:description", content: "Auditoría — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Auditoría" stage={8} stories={["HU-TR-03"]} />,
});
