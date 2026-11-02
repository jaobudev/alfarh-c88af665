import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/catalogos")({
  head: () => ({
    meta: [
      { title: "Catálogos · Alfa S.A.S." },
      { name: "description", content: "Catálogos — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Catálogos · Alfa S.A.S." },
      { property: "og:description", content: "Catálogos — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Catálogos" stage={8} stories={["HU-TR-04"]} />,
});
