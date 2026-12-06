import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/real/AuthForm';
import { routeHead,brandFromMatches } from '@/lib/route-head';
export const Route=createFileRoute('/auth')({validateSearch:(s:Record<string,unknown>):{expired?:string}=>typeof s['expired']==='string'?{expired:s['expired']}:{},head:({matches})=>routeHead('Iniciar sesión','Inicio de sesión individual de AlfaRH.',brandFromMatches(matches)),component:AuthForm});
