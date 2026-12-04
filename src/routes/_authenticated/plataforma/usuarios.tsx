import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { UsersAdmin } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/usuarios')({head:()=>routeHead('Usuarios y roles','Usuarios y roles · AlfaRH.'),component:UsersAdmin});
