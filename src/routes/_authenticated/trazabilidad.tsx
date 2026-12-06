import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { Traceability } from '@/components/real/Traceability';
export const Route=createFileRoute('/_authenticated/trazabilidad')({head:({matches})=>routeHead('Trazabilidad','Gestión autorizada de '+'trazabilidad'+' de AlfaRH.',brandFromMatches(matches)),component:Traceability});
