import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/plataforma/auditoria')({head:()=>routeHead('Auditoría','Gestión autorizada de '+'auditoría'+' de AlfaRH.'),component:()=> <PendingModule name='Auditoría'/>});
