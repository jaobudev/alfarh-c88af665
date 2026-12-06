import { createFileRoute } from '@tanstack/react-router';
import { RoleDashboard as Dashboard } from '@/components/real/RoleDashboard';
import { routeHead,brandFromMatches } from '@/lib/route-head';
export const Route=createFileRoute('/_authenticated/dashboard')({head:({matches})=>routeHead('Mi espacio de trabajo','Cuenta, habilitación y notificaciones personales de AlfaRH.',brandFromMatches(matches)),component:Dashboard});
