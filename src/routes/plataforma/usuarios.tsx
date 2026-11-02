import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/plataforma/usuarios")({
  head: () => ({
    meta: [
      { title: "Usuarios y perfiles · Alfa S.A.S." },
      { name: "description", content: "Usuarios y perfiles — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Usuarios y perfiles · Alfa S.A.S." },
      { property: "og:description", content: "Usuarios y perfiles — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="Usuarios y perfiles" stage={8} stories={["HU-TR-01"]} />,
});
