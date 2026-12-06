import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { ExceptionsPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/configuracion')({head:({matches})=>routeHead('Excepciones justificadas','Excepciones justificadas · AlfaRH.',brandFromMatches(matches)),component:ExceptionsPanel});
