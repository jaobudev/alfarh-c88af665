import { createFileRoute } from '@tanstack/react-router';
import { SupportPage } from '@/components/real/Support';
import { supportQuery } from '@/lib/engagement-query';
import { routeHead,brandFromMatches } from '@/lib/route-head';
export const Route=createFileRoute('/_authenticated/soporte')({head:({matches})=>routeHead('Ayuda y soporte','Solicitudes de ayuda, respuestas y seguimiento privado en AlfaRH Beta.',brandFromMatches(matches)),loader:({context})=>context.queryClient.ensureQueryData(supportQuery()),component:SupportPage});