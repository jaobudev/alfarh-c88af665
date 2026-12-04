import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { CatalogsPanel } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/plataforma/catalogos')({head:()=>routeHead('Catálogos','Catálogos · AlfaRH.'),component:CatalogsPanel});
