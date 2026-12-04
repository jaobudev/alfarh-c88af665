import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { AuditPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/auditoria')({head:()=>routeHead('Auditoría','Auditoría · AlfaRH.'),component:AuditPanel});
