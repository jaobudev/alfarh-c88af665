import { createFileRoute } from '@tanstack/react-router';
import { NotificationsPage } from '@/components/real/Notifications';
import { notificationsQuery } from '@/lib/engagement-query';
import { routeHead,brandFromMatches } from '@/lib/route-head';
export const Route=createFileRoute('/_authenticated/notificaciones')({head:({matches})=>routeHead('Notificaciones','Avisos personales y actividad autorizada de AlfaRH Beta.',brandFromMatches(matches)),loader:({context})=>context.queryClient.ensureQueryData(notificationsQuery()),component:NotificationsPage});