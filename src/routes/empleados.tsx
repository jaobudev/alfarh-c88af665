import { createFileRoute } from "@tanstack/react-router";
import { Employees } from '@/components/hr/Employees';

export const Route = createFileRoute("/empleados")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "M1 · Gestión de empleados · Alfa S.A.S." },
      { name: "description", content: "M1 · Gestión de empleados — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M1 · Gestión de empleados · Alfa S.A.S." },
      { property: "og:description", content: "M1 · Gestión de empleados — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Employees,
});
