import { createFileRoute } from '@tanstack/react-router';
import { Dashboard } from '@/components/real/Workspace';
import { routeHead } from '@/lib/route-head';
export const Route=createFileRoute('/_authenticated/dashboard')({head:()=>routeHead('Mi espacio de trabajo','Cuenta, habilitación y notificaciones personales de AlfaRH.'),component:Dashboard});
