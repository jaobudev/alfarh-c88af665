import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/permisos")({
  head: () => ({
    meta: [
      { title: "Roles y permisos · Alfa S.A.S." },
      { name: "description", content: "Roles y permisos — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Roles y permisos · Alfa S.A.S." },
      { property: "og:description", content: "Roles y permisos — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Roles y permisos" stage={8} stories={["HU-TR-02"]} />,
});
