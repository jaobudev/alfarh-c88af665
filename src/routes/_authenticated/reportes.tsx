import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { ReportsPage } from '@/components/modules/Reports';
export const Route=createFileRoute('/_authenticated/reportes')({head:()=>routeHead('Indicadores y reportes','Indicadores y reportes · AlfaRH.'),component:ReportsPage});
