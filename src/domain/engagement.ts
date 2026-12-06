import { z } from 'zod';
export const notificationInput=z.object({page:z.number().int().min(1).max(100000),filter:z.enum(['all','unread','read']),source:z.enum(['all','event','academic'])});
export const notificationPage=z.object({ok:z.literal(true),unread:z.number(),total:z.number(),items:z.array(z.object({id:z.string().uuid(),event:z.string(),resource_id:z.string().nullable(),created_at:z.string(),read_at:z.string().nullable(),source:z.enum(['event','academic'])}))});
export type NotificationPage=z.infer<typeof notificationPage>;
export const ticketCategory=z.enum(['acceso','documentos','vacaciones','novedades','desempeno','reportes','otro']);
export const ticketState=z.enum(['abierto','en_atencion','resuelto','cerrado']);
const safeText=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(s=>!/[<>]/.test(s),'No uses etiquetas HTML.');
export const ticketInput=z.object({category:ticketCategory,subject:safeText(5,120),description:safeText(10,2000),key:z.string().uuid()});
export const ticketUpdate=z.object({id:z.string().uuid(),message:safeText(1,2000).optional(),state:ticketState.optional(),assignedTo:z.string().uuid().nullable().optional()});
export const ticketPage=z.object({ok:z.literal(true),total:z.number(),items:z.array(z.object({id:z.string(),number:z.number(),category:ticketCategory,subject:z.string(),state:ticketState,assigned_to:z.string().nullable(),created_at:z.string(),updated_at:z.string()}))});
export type TicketPage=z.infer<typeof ticketPage>;
export const ticketDetail=z.object({ok:z.literal(true),ticket:z.object({id:z.string(),number:z.number(),category:ticketCategory,subject:z.string(),description:z.string(),state:ticketState,assignedTo:z.string().nullable(),createdAt:z.string()}),history:z.array(z.object({id:z.string(),action:z.enum(['created','response','state','assigned']),message:z.string().nullable(),state:z.string().nullable(),at:z.string(),mine:z.boolean()}))});
export type TicketDetail=z.infer<typeof ticketDetail>;
export const eventLabel=(event:string)=>({
  'account.security_pending':'Completa los pasos de seguridad de tu cuenta','account.academic_pending':'Completa el cambio inicial y la verificación de tu cuenta',
  'vacation.submitted':'Nueva solicitud de vacaciones','vacation.aprobada':'Vacaciones aprobadas','vacation.rechazada':'Solicitud de vacaciones rechazada','vacation.cancelada':'Vacaciones canceladas','vacation.disfrutada':'Disfrute de vacaciones registrado','vacation.signed_pending':'Carta firmada pendiente de revisión',
  'novelty.submitted':'Nueva novedad por revisar','novelty.aprobada':'Novedad aprobada','novelty.rechazada':'Novedad rechazada','novelty.cancelada':'Novedad cancelada',
  'evaluation.published':'Resultado de desempeño publicado','evaluation.scheduled':'Evaluación programada','evaluation.completed':'Evaluación completada','evaluation.due':'Evaluación pendiente en fecha límite',
  'document.expiry_30':'Documento próximo a vencer: 30 días','document.expiry_15':'Documento próximo a vencer: 15 días','document.expiry_7':'Documento próximo a vencer: 7 días',
  'document.submitted':'Documento recibido para revisión','document.accepted':'Documento aceptado por RRHH','document.rejected':'Documento rechazado por RRHH','support.created':'Nueva solicitud de soporte','support.updated':'Actualización de tu solicitud de soporte',
  'academic.document':'Aviso documental','academic.workflow':'Aviso de trámite',
} as Record<string,string>)[event]??'Actualización disponible';
/** Only existing, role-authorized pages are linked; destination revalidates permissions. */
export function eventDestination(event:string){
  if(event.startsWith('vacation.'))return '/vacaciones' as const;
  if(event.startsWith('novelty.'))return '/novedades' as const;
  if(event.startsWith('evaluation.'))return '/desempeno' as const;
  if(event.startsWith('document.'))return '/documentos' as const;
  if(event.startsWith('support.'))return '/soporte' as const;
  return '/dashboard' as const;
}