import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/vacaciones')({head:()=>routeHead('Vacaciones','Gestión autorizada de '+'vacaciones'+' de AlfaRH.'),component:()=> <PendingModule name='Vacaciones'/>});
