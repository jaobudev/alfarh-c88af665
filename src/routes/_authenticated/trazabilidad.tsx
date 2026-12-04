import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { Traceability } from '@/components/real/Traceability';
export const Route=createFileRoute('/_authenticated/trazabilidad')({head:()=>routeHead('Trazabilidad','Gestión autorizada de '+'trazabilidad'+' de AlfaRH.'),component:Traceability});
