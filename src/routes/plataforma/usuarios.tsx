import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/usuarios")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Usuarios · Alfa S.A.S." },
      { name: "description", content: "Usuarios — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Usuarios · Alfa S.A.S." },
      { property: "og:description", content: "Usuarios — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Usuarios" stage={8} stories={["HU-TR-01"]} />,
});
