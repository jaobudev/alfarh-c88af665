import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/empleados")({
  head: () => ({
    meta: [
      { title: "M1 · Gestión de empleados · Alfa S.A.S." },
      { name: "description", content: "M1 · Gestión de empleados — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M1 · Gestión de empleados · Alfa S.A.S." },
      { property: "og:description", content: "M1 · Gestión de empleados — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="M1 · Gestión de empleados" stage={3} stories={["HU-M1-01", "HU-M1-02", "HU-M1-03"]} />,
});
