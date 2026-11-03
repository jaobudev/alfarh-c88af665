import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/configuracion")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Parámetros pendientes · Alfa S.A.S." },
      { name: "description", content: "Parámetros pendientes — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Parámetros pendientes · Alfa S.A.S." },
      { property: "og:description", content: "Parámetros pendientes — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Parámetros pendientes" stage={8} stories={["HU-TR-04"]} />,
});
