import { createFileRoute } from "@tanstack/react-router";
import { Vacations } from '@/components/hr/Workflows';

export const Route = createFileRoute("/vacaciones")({
  head: () => ({
    meta: [
      { title: "M3 · Gestión de vacaciones · Alfa S.A.S." },
      { name: "description", content: "M3 · Gestión de vacaciones — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M3 · Gestión de vacaciones · Alfa S.A.S." },
      { property: "og:description", content: "M3 · Gestión de vacaciones — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Vacations,
});
