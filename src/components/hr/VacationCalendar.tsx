import { es } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import type { VacationRecord } from '@/store/hr-types';
export function VacationCalendar({ records, today }: { records: VacationRecord[]; today: string }) {
  const date = (value: string) => new Date(`${value}T12:00:00`);
  const first = [...records].filter(r => !['Cancelada', 'Rechazada'].includes(r.state)).sort((a, b) => a.from.localeCompare(b.from))[0];
  return <div className="mb-6 flex justify-center border bg-card"><Calendar locale={es} defaultMonth={date(first?.from ?? today)} today={date(today)} modifiers={{ requested: records.filter(r => !['Cancelada', 'Rechazada'].includes(r.state)).map(r => ({ from: date(r.from), to: date(r.to) })) }} modifiersClassNames={{ requested: 'bg-primary/15 text-primary font-semibold' }} /></div>;
}