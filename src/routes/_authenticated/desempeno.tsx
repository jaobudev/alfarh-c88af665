import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { PerformancePage } from '@/components/modules/Performance';
export const Route=createFileRoute('/_authenticated/desempeno')({head:({matches})=>routeHead('Desempeño','Desempeño · AlfaRH.',brandFromMatches(matches)),component:PerformancePage});
