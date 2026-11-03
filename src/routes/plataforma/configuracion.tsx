import { createFileRoute } from "@tanstack/react-router";
import { TechnicalControl } from '@/components/hr/TechnicalControl';

export const Route = createFileRoute("/plataforma/configuracion")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Configuración y control · Alfa S.A.S." },
      { name: "description", content: "Configuración y control — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Configuración y control · Alfa S.A.S." },
      { property: "og:description", content: "Configuración y control — prototipo de gestión de RR. HH." },
    ],
  }),
  component: TechnicalControl,
});
