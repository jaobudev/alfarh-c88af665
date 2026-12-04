import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { VacationsPage } from '@/components/modules/Vacations';
export const Route=createFileRoute('/_authenticated/vacaciones')({head:()=>routeHead('Vacaciones','Vacaciones · AlfaRH.'),component:VacationsPage});
