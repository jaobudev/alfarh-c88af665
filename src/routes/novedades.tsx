import { createFileRoute } from "@tanstack/react-router";
import { Novelties } from '@/components/hr/Workflows';
import { SourceHours } from '@/components/hr/SourceHours';

export const Route = createFileRoute("/novedades")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "M4 · Gestión de novedades · Alfa S.A.S." },
      { name: "description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M4 · Gestión de novedades · Alfa S.A.S." },
      { property: "og:description", content: "M4 · Gestión de novedades — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <><Novelties /><SourceHours /></>,
});
