import { createFileRoute } from "@tanstack/react-router";
import { Novelties } from '@/components/hr/Workflows';

export const Route = createFileRoute("/novedades")({
  head: () => ({
    meta: [
      { title: "M4 · Gestión de novedades · Alfa S.A.S." },
      { name: "description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M4 · Gestión de novedades · Alfa S.A.S." },
      { property: "og:description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Novelties,
});
