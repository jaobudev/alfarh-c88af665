import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { NoveltiesPage } from '@/components/modules/Novelties';
export const Route=createFileRoute('/_authenticated/novedades')({head:()=>routeHead('Novedades','Novedades · AlfaRH.'),component:NoveltiesPage});
