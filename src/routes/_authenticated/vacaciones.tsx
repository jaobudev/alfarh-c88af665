import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { VacationsPage } from '@/components/modules/Vacations';
export const Route=createFileRoute('/_authenticated/vacaciones')({head:({matches})=>routeHead('Vacaciones','Vacaciones · AlfaRH.',brandFromMatches(matches)),component:VacationsPage});
