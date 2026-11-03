import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/auditoria")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Bitácora · Alfa S.A.S." },
      { name: "description", content: "Bitácora — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Auditoría · Alfa S.A.S." },
      { property: "og:description", content: "Bitácora — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Bitácora" stage={8} stories={["HU-TR-03"]} />,
});
