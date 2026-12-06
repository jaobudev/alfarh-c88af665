import { createFileRoute } from '@tanstack/react-router';
import { CompanySettings } from '@/components/real/CompanySettings';
import { companyQuery } from '@/lib/company-query';
import { routeHead,brandFromMatches } from '@/lib/route-head';
export const Route=createFileRoute('/_authenticated/plataforma/empresa')({
  head:({matches})=>routeHead('Configurar empresa','Empresa, organización, reglas documentales por vínculo, marca y acceso de AlfaRH Beta.',brandFromMatches(matches)),
  loader:({context})=>context.queryClient.ensureQueryData(companyQuery),component:CompanySettings,
});