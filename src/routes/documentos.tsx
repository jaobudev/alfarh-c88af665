import { createFileRoute } from "@tanstack/react-router";
import { Documents } from '@/components/hr/Documents';

export const Route = createFileRoute("/documentos")({
  head: () => ({
    meta: [
      { title: "M2 · Gestión documental · Alfa S.A.S." },
      { name: "description", content: "M2 · Gestión documental — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "M2 · Gestión documental · Alfa S.A.S." },
      { property: "og:description", content: "M2 · Gestión documental — prototipo de gestión de RR. HH." },
    ],
  }),
  component: Documents,
});
