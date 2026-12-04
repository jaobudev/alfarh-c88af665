import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PendingModule } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/documentos')({head:()=>routeHead('Gestión documental','Gestión autorizada de '+'gestión documental'+' de AlfaRH.'),component:()=> <PendingModule name='Gestión documental'/>});
