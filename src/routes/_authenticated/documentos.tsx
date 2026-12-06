import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { DocumentsPage } from '@/components/modules/Documents';
export const Route=createFileRoute('/_authenticated/documentos')({head:({matches})=>routeHead('Gestión documental','Gestión documental · AlfaRH.',brandFromMatches(matches)),component:DocumentsPage});
