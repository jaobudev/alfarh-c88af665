import { createFileRoute } from "@tanstack/react-router";
import { Catalogs } from '@/components/hr/Catalogs';

export const Route = createFileRoute("/plataforma/catalogos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Catálogos · Alfa S.A.S." },
      { name: "description", content: "Catálogos — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Catálogos · Alfa S.A.S." },
      { property: "og:description", content: "Catálogos — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Catalogs,
});
