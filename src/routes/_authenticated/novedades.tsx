import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { NoveltiesPage } from '@/components/modules/Novelties';
export const Route=createFileRoute('/_authenticated/novedades')({head:({matches})=>routeHead('Novedades','Novedades · AlfaRH.',brandFromMatches(matches)),component:NoveltiesPage});
