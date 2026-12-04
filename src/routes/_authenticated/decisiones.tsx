import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { Decisions } from '@/components/real/Workspace';
export const Route=createFileRoute('/_authenticated/decisiones')({head:()=>routeHead('Decisiones empresariales','Gestión autorizada de '+'decisiones empresariales'+' de AlfaRH.'),component:Decisions});
