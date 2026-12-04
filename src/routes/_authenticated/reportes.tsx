import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/reportes')({head:()=>routeHead('Reportes','Gestión autorizada de '+'reportes'+' de AlfaRH.'),component:()=> <PendingModule name='Reportes'/>});
