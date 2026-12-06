import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { CatalogsPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/catalogos')({head:({matches})=>routeHead('Catálogos','Catálogos · AlfaRH.',brandFromMatches(matches)),component:CatalogsPanel});
