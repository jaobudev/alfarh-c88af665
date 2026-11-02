import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/novedades")({
  head: () => ({
    meta: [
      { title: "M4 · Gestión de novedades · Alfa S.A.S." },
      { name: "description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M4 · Gestión de novedades · Alfa S.A.S." },
      { property: "og:description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="M4 · Gestión de novedades" stage={5} stories={["HU-M4-01", "HU-M4-02", "HU-M4-03"]} />,
});
