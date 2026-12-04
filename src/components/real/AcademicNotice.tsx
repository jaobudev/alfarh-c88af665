import { TriangleAlert } from 'lucide-react';

export const ACADEMIC_NOTICE='Entorno académico — datos ficticios — SEG-02 pendiente';

export function AcademicNotice(){
  return <aside role="note" aria-label={ACADEMIC_NOTICE} className="border-l-4 border-warning bg-warning/10 p-4 text-sm">
    <p className="flex items-start gap-2 font-medium"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true"/>{ACADEMIC_NOTICE}</p>
    <p className="mt-1 text-muted-foreground">La excepción es temporal y revocable. No uses información real ni consideres aprobada la seguridad empresarial.</p>
  </aside>;
}
