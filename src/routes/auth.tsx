import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/real/AuthForm';
import { routeHead } from '@/lib/route-head';
export const Route=createFileRoute('/auth')({head:()=>routeHead('Iniciar sesión','Inicio de sesión individual de AlfaRH.'),component:AuthForm});
