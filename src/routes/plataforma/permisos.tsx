import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from '@/components/AppShell';
import { DocumentMatrix } from '@/components/hr/Documents';
import { Notice } from '@/components/hr/Common';

export const Route = createFileRoute("/plataforma/permisos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Roles y permisos · Alfa S.A.S." },
      { name: "description", content: "Roles y permisos — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Roles y permisos · Alfa S.A.S." },
      { property: "og:description", content: "Roles y permisos — prototipo de gestión de RR. HH." },
    ],
  }),
  component: () => <><PageHeader title="Roles y permisos" subtitle="Matriz documental · AC-04" /><Notice>Control simulado, no seguridad productiva · DEC-02 pendiente.</Notice><DocumentMatrix /></>,
});
