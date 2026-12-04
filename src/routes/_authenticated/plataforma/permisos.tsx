import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/plataforma/permisos')({head:()=>routeHead('Permisos','Gestión autorizada de '+'permisos'+' de AlfaRH.'),component:()=> <PendingModule name='Permisos'/>});
