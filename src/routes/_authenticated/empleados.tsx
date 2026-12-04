import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { RealEmployees,employeesQuery } from '@/components/real/Employees';
export const Route=createFileRoute('/_authenticated/empleados')({head:()=>routeHead('Empleados','Gestión autorizada de '+'empleados'+' de AlfaRH.'),loader:({context})=>context.queryClient.ensureQueryData(employeesQuery('',1)),component:RealEmployees});
