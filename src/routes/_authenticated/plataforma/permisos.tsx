import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { PermissionsMatrix } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/permisos')({head:({matches})=>routeHead('Matriz de permisos','Matriz de permisos · AlfaRH.',brandFromMatches(matches)),component:PermissionsMatrix});
