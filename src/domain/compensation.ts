import { z } from 'zod';
export const copAmount=z.string().regex(/^[0-9]{1,14}(\.[0-9]{1,2})?$/).refine(v=>BigInt(v.replace('.','').replace(/^0+/, '')||'0')>0,'El valor debe ser positivo.');
export function parseCopInput(value:string):string|null {
  const normalized=value.trim().replace(/\s/g,'');
  if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(normalized))return null;
  const amount=normalized.replaceAll('.','').replace(',','.');return copAmount.safeParse(amount).success?amount:null;
}
export function formatCop(amount:string){
  const [whole,fraction='00']=amount.split('.');if(!whole||!/^\d+$/.test(whole)||!/^\d{0,2}$/.test(fraction))return 'Valor inválido';
  return `${new Intl.NumberFormat('es-CO').format(BigInt(whole))},${fraction.padEnd(2,'0')} COP`;
}
export const compensationEntry=z.object({id:z.string(),amount:z.string(),currency:z.literal('COP'),kind:z.enum(['salario','honorarios','apoyo_aprendizaje']),from:z.string(),to:z.string().nullable()});
export const compensationPage=z.object({ok:z.literal(true),current:compensationEntry.nullable(),history:z.array(compensationEntry)});
export const compensationInput=z.object({employeeId:z.string().uuid(),amount:copAmount,from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()}).refine(v=>!v.to||v.to>=v.from,'Fechas de vigencia incoherentes.');
export type CompensationPage=z.infer<typeof compensationPage>;
export type CompensationInput=z.infer<typeof compensationInput>;
export const compensationKindLabel={salario:'Salario mensual',honorarios:'Honorarios mensuales',apoyo_aprendizaje:'Apoyo de aprendizaje'};