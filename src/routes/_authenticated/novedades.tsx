import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/novedades')({head:()=>routeHead('Novedades','Gestión autorizada de '+'novedades'+' de AlfaRH.'),component:()=> <PendingModule name='Novedades'/>});
