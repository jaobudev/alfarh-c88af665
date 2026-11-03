import { createFileRoute } from "@tanstack/react-router";
import { Reports } from '@/components/hr/Reports';

export const Route = createFileRoute("/reportes")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "M6 · Reportes e indicadores · Alfa S.A.S." },
      { name: "description", content: "M6 · Reportes e indicadores — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M6 · Reportes e indicadores · Alfa S.A.S." },
      { property: "og:description", content: "M6 · Reportes e indicadores — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Reports,
});
