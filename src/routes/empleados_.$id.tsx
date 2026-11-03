import { createFileRoute } from '@tanstack/react-router';
import { EmployeeDetail } from '@/components/hr/Employees';
export const Route = createFileRoute('/empleados_/$id')({
  head: ({ params }) => ({ meta: [{ title: `Ficha ${params.id} · Empleados Alfa S.A.S.` }, { name: 'description', content: 'Identificación, información laboral y movimientos del trabajador ficticio.' }, { property: 'og:title', content: `Ficha ${params.id} · Alfa S.A.S.` }, { property: 'og:description', content: 'Ficha laboral e historial del prototipo de RR. HH.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: EmployeePage,
});
function EmployeePage() { const { id } = Route.useParams(); return <EmployeeDetail id={id} />; }