import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/plataforma/configuracion')({head:()=>routeHead('Configuración','Gestión autorizada de '+'configuración'+' de AlfaRH.'),component:()=> <PendingModule name='Configuración'/>});
