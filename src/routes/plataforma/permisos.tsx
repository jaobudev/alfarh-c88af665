import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/permisos")({
  head: () => ({
    meta: [
      { title: "Matriz de permisos · Alfa S.A.S." },
      { name: "description", content: "Matriz de permisos — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Matriz de permisos · Alfa S.A.S." },
      { property: "og:description", content: "Matriz de permisos — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Matriz de permisos" stage={8} stories={["HU-TR-02"]} />,
});
