import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/plataforma/usuarios')({head:()=>routeHead('Usuarios','Gestión autorizada de '+'usuarios'+' de AlfaRH.'),component:()=> <PendingModule name='Usuarios'/>});
