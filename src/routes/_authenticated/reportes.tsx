import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { ReportsPage } from '@/components/modules/Reports';
export const Route=createFileRoute('/_authenticated/reportes')({head:({matches})=>routeHead('Indicadores y reportes','Indicadores y reportes · AlfaRH.',brandFromMatches(matches)),component:ReportsPage});
