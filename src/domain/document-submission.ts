import {z} from 'zod';
export const submissionKinds=['identificacion','contrato','eps','arl','pension','hoja_vida','desprendible','otro','carta_vacaciones','soporte_novedad'] as const;
export const submissionKind=z.enum(submissionKinds);
export type SubmissionKind=z.infer<typeof submissionKind>;
export const submissionLabels:Record<SubmissionKind,string>={identificacion:'Identificación',contrato:'Contrato',eps:'Afiliación EPS',arl:'Afiliación ARL',pension:'Afiliación pensión',hoja_vida:'Hoja de vida',desprendible:'Desprendible de nómina firmado',otro:'Otro documento',carta_vacaciones:'Carta de vacaciones firmada',soporte_novedad:'Soporte de novedad'};
export const submissionInput=z.object({key:z.string().uuid(),kind:submissionKind,resourceId:z.string().uuid().nullable(),name:z.string().trim().min(5).max(180).regex(/\.pdf$/i),observations:z.string().trim().max(500),base64:z.string().min(8).max(13981016)}).strict().refine(x=>(x.kind==='carta_vacaciones'||x.kind==='soporte_novedad')===Boolean(x.resourceId),'Selecciona el trámite correspondiente.');
export type SubmissionInput=z.infer<typeof submissionInput>;
export const submissionRow=z.object({id:z.string().uuid(),kind:submissionKind,employee:z.string(),code:z.string(),resourceId:z.string().uuid().nullable(),name:z.string(),observations:z.string(),state:z.enum(['pendiente','recibido','fallido','aceptado','rechazado']),createdAt:z.string(),reviewReason:z.string().nullable(),versionId:z.string().uuid().nullable()});
export type SubmissionRow=z.infer<typeof submissionRow>;
export class PrivatePdfPolicy {
 static readonly maxBytes=10*1024*1024;
 static valid(bytes:Uint8Array){return bytes.length>8&&bytes.length<=this.maxBytes&&[37,80,68,70,45].every((b,i)=>bytes[i]===b);}
}
