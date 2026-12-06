import { createFileRoute } from '@tanstack/react-router';
import { routeHead,brandFromMatches } from '@/lib/route-head';
import { DecisionConfigurator } from '@/components/modules/Platform';
export const Route=createFileRoute('/_authenticated/decisiones')({head:({matches})=>routeHead('Decisiones empresariales','Decisiones empresariales · AlfaRH.',brandFromMatches(matches)),component:DecisionConfigurator});
