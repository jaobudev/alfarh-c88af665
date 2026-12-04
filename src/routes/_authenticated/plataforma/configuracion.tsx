import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { ExceptionsPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/configuracion')({head:()=>routeHead('Excepciones justificadas','Excepciones justificadas · AlfaRH.'),component:ExceptionsPanel});
