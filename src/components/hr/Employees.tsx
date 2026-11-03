import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Download, Plus, Save, Upload, ArrowLeft } from 'lucide-react';
import { useStore } from '@/store/store';
import { employeeErrors, inScope, sampleImport } from '@/store/hr-domain';
import type { EmployeeInput } from '@/store/hr-types';
import { PageHeader } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Choice, Feedback, GridTable, Notice, Status, TextField, downloadText, sectionTitle } from './Common';

const blank = (id: string): EmployeeInput => ({ id, documentType: 'DEMO', document: '', name: '', position: 'Analista', area: 'Operaciones', hireDate: '', contract: 'Indefinido', managerId: 'E001', status: 'Activo', endDate: '' });
function EmployeeForm({ initial }: { initial: EmployeeInput }) {
  const { state, dispatch } = useStore(); const [form, setForm] = useState(initial); const [submitted, setSubmitted] = useState(false); const c = state.hr.catalogs; const disabled = state.role !== 'rrhh';
  const update = (k: keyof EmployeeInput, v: string | null) => setForm(f => ({ ...f, [k]: v }));
  const errors = employeeErrors(state, form);
  const mark = (field: string) => c.requiredEmployee.includes(field) ? ' *' : '';
  return <form onSubmit={e => { e.preventDefault(); setSubmitted(true); dispatch({ type: 'hr', command: { kind: 'saveEmployee', employee: form } }); }}>
    <Notice>Campos ilustrativos · DEC-01 aprobada para el prototipo. Los campos marcados * son obligatorios en esta demostración.</Notice>
    <div className="grid gap-4 sm:grid-cols-2">
      <Choice label={`Tipo de identificación${c.requiredEmployee.includes('documentType') ? ' *' : ''}`} value={form.documentType} onChange={v => update('documentType', v)} options={c.identificationTypes} disabled={disabled} />
      {(['document', 'name', 'hireDate', 'endDate'] as const).map(k => <TextField key={k} label={`${({ document: 'Número de identificación', name: 'Nombre', hireDate: 'Fecha de ingreso', endDate: 'Fecha de retiro' })[k]}${c.requiredEmployee.includes(k) ? ' *' : ''}`} value={form[k]} onChange={v => update(k, v)} type={k.includes('Date') ? 'date' : 'text'} disabled={disabled} />)}
      <Choice label={`Cargo${mark('position')}`} value={form.position} onChange={v => update('position', v)} options={c.positions} disabled={disabled} />
      <Choice label={`Dependencia${mark('area')}`} value={form.area} onChange={v => update('area', v)} options={c.areas} disabled={disabled} />
      <Choice label={`Contrato${mark('contract')}`} value={form.contract} onChange={v => update('contract', v)} options={c.contracts} disabled={disabled} />
      <Choice label={`Estado de vinculación${mark('status')}`} value={form.status} onChange={v => update('status', v)} options={['Activo', 'Inactivo']} disabled={disabled} />
      <Choice label={`Jefatura${mark('managerId')}`} value={form.managerId ?? ''} onChange={v => update('managerId', v || null)} options={[{ value: '', label: 'Sin jefatura' }, ...state.employees.filter(e => e.id !== form.id && !e.managerId).map(e => ({ value: e.id, label: `${e.id} · ${e.name}` }))]} disabled={disabled} />
    </div>
    {submitted && errors.length > 0 && <ul role="alert" className="mt-4 list-inside list-disc text-sm text-destructive">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
    <div className="mt-5 flex justify-end"><Button type="submit"><Save className="h-4 w-4" />{disabled ? 'Solicitar edición' : 'Guardar ficha'}</Button></div><Feedback />
  </form>;
}
export function Employees() {
  const { state, dispatch } = useStore(); const [q, setQ] = useState(''); const [area, setArea] = useState('all'); const [status, setStatus] = useState('all'); const [open, setOpen] = useState(false);
  const employees = state.employees.filter(e => inScope(state, e.id) && `${e.name} ${e.document} ${e.id}`.toLowerCase().includes(q.toLowerCase()) && (area === 'all' || e.area === area) && (status === 'all' || e.status === status));
  return <><PageHeader title="M1 · Empleados" subtitle="Fichas e historial laboral · AC-01 y AC-02"><div className="flex gap-2">{state.role === 'rrhh' && <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button><Plus className="h-4 w-4" />Registrar trabajador</Button></DialogTrigger><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Registro de trabajador ficticio</DialogTitle></DialogHeader><EmployeeForm initial={blank(`EMP-N${state.employees.length + 1}`)} /></DialogContent></Dialog>}</div></PageHeader>
    <div className="mb-5 grid gap-3 sm:grid-cols-3"><TextField label="Buscar empleados" value={q} onChange={setQ} /><Choice label="Dependencia" value={area} onChange={setArea} options={[{ value: 'all', label: 'Todas' }, ...state.hr.catalogs.areas]} /><Choice label="Estado" value={status} onChange={setStatus} options={[{ value: 'all', label: 'Todos' }, 'Activo', 'Inactivo']} /></div>
    <GridTable headers={['Identificación', 'Trabajador', 'Cargo / dependencia', 'Ingreso', 'Estado', 'Ficha']} rows={employees.map(e => [<span className="font-mono text-xs">{state.hr.employeeTypes[e.id] ?? 'DEMO'} · {e.document}</span>, <div><strong>{e.name}</strong><div className="text-xs text-muted-foreground">{e.id}</div></div>, <div>{e.position}<div className="text-xs text-muted-foreground">{e.area}</div></div>, e.hireDate, <Status value={e.status} />, <Button variant="outline" size="sm" asChild><Link to="/empleados/$id" params={{ id: e.id }}>Ver ficha</Link></Button>])} />
    {state.role === 'rrhh' && <section className="mt-8 border-t pt-2">{sectionTitle('Importación local · 100 filas sintéticas')}<Notice>Formato CSV ilustrativo de demostración; DEC aprobadas. No utilice datos reales.</Notice><div className="flex flex-wrap items-end gap-3"><Button variant="outline" onClick={() => downloadText('empleados-100-sinteticos.csv', sampleImport(), 'text/csv')}><Download className="h-4 w-4" />Archivo de prueba</Button><label className="grid gap-2 text-sm"><span className="flex gap-2"><Upload className="h-4 w-4" />Importar archivo CSV</span><Input aria-label="Importar archivo CSV" type="file" accept=".csv,text/csv" onChange={async e => { const input = e.currentTarget; const file = input.files?.[0]; if (!file) return; const text = await file.text(); dispatch({ type: 'hr', command: { kind: 'importEmployees', text } }); input.value = ''; }} /></label></div><Feedback />{state.hr.imports.length > 0 && <GridTable headers={['Fila', 'Identificación', 'Resultado', 'Motivo']} rows={state.hr.imports.map(r => [r.row, r.document, <Status value={r.accepted ? 'Aceptada' : 'Rechazada'} />, r.reason])} />}</section>}
  </>;
}
export function EmployeeDetail({ id }: { id: string }) {
  const { state } = useStore(); const e = state.employees.find(e => e.id === id); if (!e || !inScope(state, id)) return <Notice>Acceso denegado: ficha no autorizada o inexistente.</Notice>;
  const input = { ...e, documentType: state.hr.employeeTypes[id] ?? 'DEMO', endDate: state.hr.terminationDates[id] ?? '' };
  return <><PageHeader title={e.name} subtitle={`${e.id} · Ficha laboral ficticia`}><Button variant="outline" asChild><Link to="/empleados"><ArrowLeft className="h-4 w-4" />Empleados</Link></Button></PageHeader><EmployeeForm key={`${id}-${state.role}`} initial={input} />{sectionTitle('Movimientos e historial laboral')}<GridTable headers={['Fecha y hora', 'Responsable', 'Campo', 'Valor anterior', 'Valor nuevo']} rows={(state.hr.movements[id] ?? []).map(m => [m.at.slice(0, 19).replace('T', ' '), m.user, { position: 'Cargo', area: 'Dependencia', status: 'Estado' }[m.field] ?? m.field, m.before, m.after])} />{sectionTitle('Registro de modificaciones')}<GridTable headers={['Fecha', 'Acción', 'Detalle']} rows={state.audit.filter(a => a.detail.startsWith(`${id} ·`)).map(a => [a.at.slice(0, 19).replace('T', ' '), a.action, a.detail])} /></>;
}