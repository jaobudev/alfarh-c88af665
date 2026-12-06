import {z} from 'zod';
export const templateKind=z.enum(["certificate","certificate_salary","vacation_letter","digital_card","termination_letter","exit_exam_letter"]);
export type TemplateKind=z.infer<typeof templateKind>;
export const TEMPLATE_LABELS:Record<TemplateKind,string>={certificate:'Certificado laboral sin salario',certificate_salary:'Certificado laboral con salario',vacation_letter:'Carta de vacaciones',digital_card:'Carnet digital',termination_letter:'Carta de terminación de contrato',exit_exam_letter:'Carta para examen médico de egreso'};
const common=['empresa','nit','direccion','ciudad','nombre','documento','tipo_documento','cargo','fecha_ingreso','fecha_retiro','contrato','estado','fecha_expedicion'];
export class DocumentTemplatePolicy {
  static variables(kind:TemplateKind){return [...common,...(kind==='certificate_salary'?['salario','moneda','tipo_remuneracion']:kind==='vacation_letter'?['desde','hasta','dias','aprobada']:[])];}
  static unknown(kind:TemplateKind,body:string){const permitted=new Set(this.variables(kind));return [...new Set(Array.from(body.matchAll(/\{([^{}]+)\}/g),m=>m[1]??''))].filter(k=>!permitted.has(k));}
}
export const templateDraft=z.object({kind:templateKind,revision:z.number().int().min(0),title:z.string().trim().min(3).max(100),body:z.string().trim().min(20).max(6000),signatory:z.string().trim().min(3).max(160)}).superRefine((v,c)=>{
  const unknown=DocumentTemplatePolicy.unknown(v.kind,v.body);if(unknown.length)c.addIssue({code:'custom',path:['body'],message:'Variables no permitidas: '+unknown.join(', ')});
});
export type TemplateDraft=z.infer<typeof templateDraft>;
export const templateList=z.object({ok:z.literal(true),items:z.array(z.object({kind:templateKind,revision:z.number().int().positive(),title:z.string(),body:z.string(),signatory:z.string(),createdAt:z.string()}))});
export type TemplateVersion=z.infer<typeof templateList>['items'][number];
