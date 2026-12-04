import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/plataforma/catalogos')({head:()=>routeHead('Catálogos','Gestión autorizada de '+'catálogos'+' de AlfaRH.'),component:()=> <PendingModule name='Catálogos'/>});
