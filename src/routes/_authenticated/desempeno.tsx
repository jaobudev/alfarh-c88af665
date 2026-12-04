import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PerformancePage } from '@/components/modules/Performance';
export const Route=createFileRoute('/_authenticated/desempeno')({head:()=>routeHead('Desempeño','Desempeño · AlfaRH.'),component:PerformancePage});
