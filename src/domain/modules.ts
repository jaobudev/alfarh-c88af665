import { z } from 'zod';

/** Uniform result returned by every authorized database use case. */
export const rpcResultSchema = z.object({ ok:z.boolean(), error:z.string().optional(), decision:z.string().optional() }).passthrough();
export type RpcResult = z.infer<typeof rpcResultSchema> & Record<string, unknown>;

/** Documented constants (formulation document / Knowledge), not business parameters pending approval. */
export const DOCUMENTED = {
  alertMilestones:[30,15,7] as const,
  evaluationTolerance:0.01,
  weightTotal:100,
  executableExtensions:['exe','bat','cmd','com','msi','sh','js','vbs','ps1','jar','scr','dll','html','htm','svg'],
} as const;

export type VacationMovementKind='reconocido'|'ajuste'|'disfrutado'|'compensado'|'reserva'|'liberacion';
/** M3 balance: recognized + authorized adjustments − enjoyed − validly compensated − reserved (net of releases). */
export class VacationBalance {
  constructor(private readonly movements:ReadonlyArray<{kind:VacationMovementKind;days:number}>) {}
  private sum(kind:VacationMovementKind){ return this.movements.filter(m=>m.kind===kind).reduce((a,m)=>a+m.days,0); }
  get reserved(){ return this.sum('reserva')-this.sum('liberacion'); }
  get available(){ return this.sum('reconocido')+this.sum('ajuste')-this.sum('disfrutado')-this.sum('compensado')-this.reserved; }
  canRequest(days:number){ return days>0 && days<=this.available; }
}

export const VACATION_STATES=['borrador','radicada','en_aprobacion','aprobada','rechazada','cancelada','disfrutada'] as const;
export type VacationState=typeof VACATION_STATES[number];
const vacationTransitions:Record<VacationState,readonly VacationState[]>={borrador:['radicada','cancelada'],radicada:['en_aprobacion','aprobada','rechazada','cancelada'],en_aprobacion:['aprobada','rechazada','cancelada'],aprobada:['cancelada','disfrutada'],rechazada:[],cancelada:[],disfrutada:[]};
export function canTransition(from:VacationState,to:VacationState){ return vacationTransitions[from].includes(to); }

export function rangesOverlap(a:{from:string;to:string},b:{from:string;to:string}){ return a.from<=b.to && b.from<=a.to; }

/** M5 weighted evaluation. Weights must total exactly 100 %. */
export class WeightedEvaluation {
  constructor(private readonly weights:ReadonlyArray<{id:string;weight:number}>, private readonly scale:{min:number;max:number}) {}
  static weightsValid(weights:ReadonlyArray<{weight:number}>){ return Math.abs(weights.reduce((a,w)=>a+w.weight,0)-DOCUMENTED.weightTotal)<0.001 && weights.every(w=>w.weight>0); }
  result(scores:Record<string,number>):number {
    if(!WeightedEvaluation.weightsValid(this.weights)) throw new Error('Las ponderaciones deben sumar 100 %.');
    let total=0;
    for(const w of this.weights){ const s=scores[w.id]; if(s===undefined) throw new Error('Falta puntaje.'); if(s<this.scale.min||s>this.scale.max) throw new Error('Puntaje fuera de escala.'); total+=s*w.weight; }
    return Math.round(total)/100;
  }
}

/** M6 rate with explicit "No calculable" for zero denominator or missing approved inputs. */
export type Indicator = { value:number|null; reason?:string; numerator?:number; denominator?:number };
export function rate(numerator:number|null, denominator:number|null):Indicator {
  if(numerator===null||denominator===null) return {value:null,reason:'Datos faltantes'};
  if(denominator===0) return {value:null,reason:'Denominador cero'};
  return {value:Math.round(numerator/denominator*10000)/100,numerator,denominator};
}
export function displayIndicator(i:Indicator){ return i.value===null?'No calculable':`${i.value.toFixed(2)} %`; }
export function averageHeadcount(start:number,end:number){ return (start+end)/2; }

export function isExecutable(fileName:string){ const ext=fileName.toLowerCase().split('.').pop()??''; return !fileName.includes('.')||(DOCUMENTED.executableExtensions as readonly string[]).includes(ext); }

/** Value shapes for pending decisions. The app only records a value an authorized owner approved, with evidence. */
export const decisionValueSchemas:Record<string,z.ZodTypeAny>={
  'm1.top_hierarchy_positions':z.object({position_codes:z.array(z.string().min(1)).min(1)}),
  'm2.allowed_formats':z.object({extensions:z.array(z.string().regex(/^[a-z0-9]{2,5}$/)).min(1),mime_types:z.array(z.string().min(3)).min(1)}),
  'm2.max_file_size':z.object({bytes:z.number().int().positive()}),
  'm2.retention':z.object({years:z.number().positive(),scope:z.string().min(3)}),
  'm2.alert_recipients':z.object({roles:z.array(z.enum(['rrhh','jefe','titular','ti','direccion'])).min(1)}),
  'm2.alert_timezone':z.object({zone:z.string().min(3)}),
  'm2.alert_calendar':z.object({cron:z.string().min(9),description:z.string().min(3)}),
  'm2.alert_channels':z.object({channels:z.array(z.enum(['interno','correo'])).min(1)}),
  'm2.certificate_template':z.object({title:z.string().min(3),body:z.string().min(20),signatory:z.string().min(3)}),
  'm2.required_documents':z.object({catalog_codes:z.array(z.string().min(1)).min(1)}),
  'm3.calendar':z.object({workdays:z.array(z.enum(['1','2','3','4','5','6','7'])).min(1)}),
  'm3.holidays':z.object({source:z.string().min(3),year:z.number().int()}),
  'm3.accrual':z.object({days_per_year:z.number().positive(),proportional:z.boolean(),notes:z.string()}),
  'm3.advances':z.object({allowed:z.boolean(),max_days:z.number().min(0)}),
  'm3.cancellation':z.object({release:z.enum(['total','dias_no_disfrutados']),notice_days:z.number().int().min(0)}),
  'm3.letter_template':z.object({title:z.string().min(3),body:z.string().min(20),signatory:z.string().min(3)}),
  'm3.permissions_discount':z.object({discount:z.boolean(),rule:z.string().min(3)}),
  'm4.catalog_rules':z.object({summary:z.string().min(10)}),
  'm4.overlap_rules':z.object({allow_overlap:z.boolean(),summary:z.string().min(10)}),
  'm5.scale':z.object({min:z.number(),max:z.number(),descriptors:z.array(z.string()).min(2)}).refine(v=>v.max>v.min,'max>min'),
  'm5.weights':z.object({policy:z.string().min(10)}),
  'm6.scheduled_hours':z.object({hours_per_employee_period:z.number().positive(),basis:z.string().min(3)}),
  'm6.absence_eligibility':z.object({summary:z.string().min(10)}),
  'email.sender':z.object({from_name:z.string().min(2),domain:z.string().min(3)}),
};
export function fillTemplate(body:string, data:Record<string,unknown>){ return body.replace(/\{(\w+)\}/g,(_,k:string)=>data[k]===null||data[k]===undefined?'':String(data[k])); }

/** Typed form descriptors for each configurable decision (no free-form JSON). Values start empty; nothing is pre-filled. */
export type DecisionField={name:string;label:string;kind:'text'|'textarea'|'number'|'int'|'bool'|'list'|'multi'|'enum';options?:Array<[string,string]>;hint?:string};
const ROLE_OPTS:Array<[string,string]>=[['rrhh','RRHH'],['jefe','Jefatura'],['titular','Titular del documento'],['ti','TI'],['direccion','Dirección']];
const TPL:DecisionField[]=[{name:'title',label:'Título',kind:'text'},{name:'body',label:'Cuerpo (variables entre llaves, p. ej. {nombre})',kind:'textarea'},{name:'signatory',label:'Firmante (cargo)',kind:'text'}];
export const decisionFields:Record<string,DecisionField[]>={
  'm1.top_hierarchy_positions':[{name:'position_codes',label:'Códigos de cargo de máxima jerarquía',kind:'list',hint:'Uno por línea; deben existir en el catálogo de cargos.'}],
  'm2.allowed_formats':[{name:'extensions',label:'Extensiones permitidas',kind:'list',hint:'Sin punto, una por línea (ej. pdf).'},{name:'mime_types',label:'Tipos MIME permitidos',kind:'list'}],
  'm2.max_file_size':[{name:'bytes',label:'Tamaño máximo por archivo (bytes)',kind:'int'}],
  'm2.retention':[{name:'years',label:'Años de conservación',kind:'number'},{name:'scope',label:'Alcance / fundamento',kind:'textarea'}],
  'm2.alert_recipients':[{name:'roles',label:'Destinatarios de alertas',kind:'multi',options:ROLE_OPTS}],
  'm2.alert_timezone':[{name:'zone',label:'Zona horaria IANA',kind:'text',hint:'Ej. formato Region/Ciudad.'}],
  'm2.alert_calendar':[{name:'cron',label:'Expresión de calendario (cron, 5 campos)',kind:'text'},{name:'description',label:'Descripción legible del calendario',kind:'text'}],
  'm2.alert_channels':[{name:'channels',label:'Canales',kind:'multi',options:[['interno','Notificación interna'],['correo','Correo electrónico']]}],
  'm2.certificate_template':TPL,
  'm2.required_documents':[{name:'catalog_codes',label:'Códigos de tipos documentales obligatorios',kind:'list'}],
  'm3.calendar':[{name:'workdays',label:'Días hábiles',kind:'multi',options:[['1','Lunes'],['2','Martes'],['3','Miércoles'],['4','Jueves'],['5','Viernes'],['6','Sábado'],['7','Domingo']]}],
  'm3.holidays':[{name:'source',label:'Fuente oficial de festivos',kind:'text'},{name:'year',label:'Año',kind:'int'}],
  'm3.accrual':[{name:'days_per_year',label:'Días hábiles reconocidos por año',kind:'number'},{name:'proportional',label:'Reconocimiento proporcional',kind:'bool'},{name:'notes',label:'Excepciones y notas',kind:'textarea'}],
  'm3.advances':[{name:'allowed',label:'Se permiten anticipos',kind:'bool'},{name:'max_days',label:'Máximo de días anticipados',kind:'number'}],
  'm3.cancellation':[{name:'release',label:'Liberación al cancelar',kind:'enum',options:[['total','Total'],['dias_no_disfrutados','Solo días no disfrutados']]},{name:'notice_days',label:'Días de antelación',kind:'int'}],
  'm3.letter_template':TPL,
  'm3.permissions_discount':[{name:'discount',label:'Los permisos descuentan vacaciones',kind:'bool'},{name:'rule',label:'Regla aplicable',kind:'textarea'}],
  'm4.catalog_rules':[{name:'summary',label:'Reglas del catálogo de novedades',kind:'textarea'}],
  'm4.overlap_rules':[{name:'allow_overlap',label:'Se permite solapamiento',kind:'bool'},{name:'summary',label:'Regla detallada',kind:'textarea'}],
  'm5.scale':[{name:'min',label:'Valor mínimo',kind:'number'},{name:'max',label:'Valor máximo',kind:'number'},{name:'descriptors',label:'Descriptores (de menor a mayor)',kind:'list'}],
  'm5.weights':[{name:'policy',label:'Política de ponderación',kind:'textarea'}],
  'm6.scheduled_hours':[{name:'hours_per_employee_period',label:'Horas programadas por empleado y periodo',kind:'number'},{name:'basis',label:'Base del cálculo',kind:'text'}],
  'm6.absence_eligibility':[{name:'summary',label:'Qué cuenta como ausentismo',kind:'textarea'}],
  'email.sender':[{name:'from_name',label:'Nombre visible del remitente',kind:'text'},{name:'domain',label:'Dominio verificado del remitente',kind:'text'}],
};
/** Converts raw form strings to the typed value; the zod schema stays the single source of validation. */
export function buildDecisionValue(key:string, raw:Record<string,string|string[]|boolean>){
  const out:Record<string,unknown>={};
  for(const f of decisionFields[key]??[]){ const v=raw[f.name];
    if(f.kind==='bool') out[f.name]=v===true;
    else if(f.kind==='multi') out[f.name]=Array.isArray(v)?v:[];
    else if(f.kind==='list') out[f.name]=String(v??'').split('\n').map(x=>x.trim()).filter(Boolean);
    else if(f.kind==='number'||f.kind==='int') out[f.name]=v===''||v===undefined?NaN:Number(v);
    else out[f.name]=String(v??'').trim(); }
  return decisionValueSchemas[key]?.safeParse(out);
}
