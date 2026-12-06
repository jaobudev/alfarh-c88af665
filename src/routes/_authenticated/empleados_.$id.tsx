import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { RealEmployeeDetail,detailQuery } from '@/components/real/Employees';
export const Route=createFileRoute('/_authenticated/empleados_/$id')({head:({matches})=>routeHead('Ficha laboral','Ficha e historial laboral autorizados de AlfaRH.',brandFromMatches(matches)),loader:({context,params})=>context.queryClient.ensureQueryData(detailQuery(params.id)),component:()=> <RealEmployeeDetail id={Route.useParams().id}/>});
