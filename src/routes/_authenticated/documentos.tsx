import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { DocumentsPage } from '@/components/modules/Documents';
export const Route=createFileRoute('/_authenticated/documentos')({head:()=>routeHead('Gestión documental','Gestión documental · AlfaRH.'),component:DocumentsPage});
