import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { AuditPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/auditoria')({head:({matches})=>routeHead('Registros / Logs','Registros técnicos y funcionales autorizados de AlfaRH Beta.',brandFromMatches(matches)),component:AuditPanel});
