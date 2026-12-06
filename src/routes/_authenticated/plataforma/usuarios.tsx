import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { UsersAdmin } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/usuarios')({head:({matches})=>routeHead('Usuarios y roles','Usuarios y roles · AlfaRH.',brandFromMatches(matches)),component:UsersAdmin});
