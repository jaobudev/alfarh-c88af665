import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { JobsPanel } from '@/components/modules/Configurators';
export const Route=createFileRoute('/_authenticated/plataforma/tareas')({head:()=>routeHead('Tareas y correo','Tareas programadas y bandeja de correo · AlfaRH.'),component:JobsPanel});
