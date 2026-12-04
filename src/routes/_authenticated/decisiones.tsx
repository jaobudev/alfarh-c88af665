import { createFileRoute } from '@tanstack/react-router';
import { routeHead } from '@/lib/route-head';
import { DecisionConfigurator } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/decisiones')({head:()=>routeHead('Decisiones empresariales','Decisiones empresariales · AlfaRH.'),component:DecisionConfigurator});
