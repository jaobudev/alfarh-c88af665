import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/configuracion")({
  head: () => ({
    meta: [
      { title: "Configuración · Alfa S.A.S." },
      { name: "description", content: "Configuración — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Configuración · Alfa S.A.S." },
      { property: "og:description", content: "Configuración — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Configuración" stage={8} stories={["HU-TR-04"]} />,
});
