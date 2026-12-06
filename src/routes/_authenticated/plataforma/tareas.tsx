import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { JobsPanel } from '@/components/modules/Configurators';
export const Route=createFileRoute('/_authenticated/plataforma/tareas')({head:({matches})=>routeHead('Tareas y correo','Tareas programadas y bandeja de correo · AlfaRH.',brandFromMatches(matches)),component:JobsPanel});
