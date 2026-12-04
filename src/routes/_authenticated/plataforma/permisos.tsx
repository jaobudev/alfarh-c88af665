import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { PermissionsMatrix } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/permisos')({head:()=>routeHead('Matriz de permisos','Matriz de permisos · AlfaRH.'),component:PermissionsMatrix});
