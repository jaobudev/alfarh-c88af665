import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from '@/components/AppShell';
import { useStore } from '@/store/store';
import { GridTable, Notice } from '@/components/hr/Common';
import { ROLES } from '@/store/types';

export const Route = createFileRoute("/plataforma/auditoria")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Bitácora · Alfa S.A.S." },
      { name: "description", content: "Bitácora — prototipo de gestión de RR. HH. de Empresa Alfa S.A.S." },
      { property: "og:title", content: "Auditoría · Alfa S.A.S." },
      { property: "og:description", content: "Bitácora — prototipo de gestión de RR. HH." },
    ],
  }),
  component: AuditPage,
});

function AuditPage() { const { state } = useStore(); return <><PageHeader title="Bitácora de auditoría" subtitle="Registro transversal en memoria · M1–M4" /><Notice>Eventos simulados. Sin contenido clínico, archivos ni motivos sensibles; al recargar se restablecen.</Notice><GridTable headers={['Fecha y hora', 'Responsable / perfil', 'Acción', 'Recurso', 'Valores y resultado']} rows={state.audit.map(a => [a.at.slice(0, 19).replace('T', ' '), ROLES.find(r => r.id === a.role)?.label, a.action, a.resource, a.detail])} /></>; }
