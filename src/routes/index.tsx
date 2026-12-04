import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/real/AuthForm';
import { routeHead } from '@/lib/route-head';
export const Route=createFileRoute('/')({head:()=>routeHead('Acceso Alfa S.A.S.','Acceso individual a la gestión de Recursos Humanos de Alfa S.A.S.'),component:AuthForm});
