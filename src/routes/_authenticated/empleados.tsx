import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { RealEmployees,employeesQuery,EMPTY_SEARCH } from '@/components/real/Employees';
export const Route=createFileRoute('/_authenticated/empleados')({head:({matches})=>routeHead('Empleados','Gestión autorizada de '+'empleados'+' de AlfaRH.',brandFromMatches(matches)),loader:({context})=>context.queryClient.ensureQueryData(employeesQuery(EMPTY_SEARCH)),component:RealEmployees});
