import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/desempeno')({head:()=>routeHead('Desempeño','Gestión autorizada de '+'desempeño'+' de AlfaRH.'),component:()=> <PendingModule name='Desempeño'/>});
