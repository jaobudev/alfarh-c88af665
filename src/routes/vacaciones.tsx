import { createFileRoute } from "@tanstack/react-router";
import { StagePending } from "@/components/AppShell";

export const Route = createFileRoute("/vacaciones")({
  head: () => ({
    meta: [
      { title: "M3 · Gestión de vacaciones · Alfa S.A.S." },
      { name: "description", content: "M3 · Gestión de vacaciones — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M3 · Gestión de vacaciones · Alfa S.A.S." },
      { property: "og:description", content: "M3 · Gestión de vacaciones — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <StagePending title="M3 · Gestión de vacaciones" stage={5} stories={["HU-M3-01", "HU-M3-02", "HU-M3-03"]} />,
});
