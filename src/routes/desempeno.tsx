import { createFileRoute } from "@tanstack/react-router";
import { Performance } from '@/components/hr/Performance';

export const Route = createFileRoute("/desempeno")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "M5 · Evaluación del desempeño · Alfa S.A.S." },
      { name: "description", content: "M5 · Evaluación del desempeño — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M5 · Evaluación del desempeño · Alfa S.A.S." },
      { property: "og:description", content: "M5 · Evaluación del desempeño — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Performance,
});
