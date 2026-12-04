/**
 * E-mail outbox dispatcher (server only). The provider is an adapter selected by server configuration;
 * no provider is active until the sender domain is set up and approved. Bodies and secrets are never stored in the outbox.
 */
export interface EmailProvider { readonly name:string; send(msg:{to:string;subject:string;text:string;idempotencyKey:string}):Promise<{ok:true}|{ok:false;error:string;retry:boolean}>; }

/** Returns the configured provider or null. A real adapter is added only after the sender domain exists (see docs/MANUAL-TECNICO.md §Correo). */
export function configuredProvider():EmailProvider|null { return null; }

const SUBJECTS:Record<string,string>={
  'document.expiry_30':'Documento por vencer en 30 días','document.expiry_15':'Documento por vencer en 15 días','document.expiry_7':'Documento por vencer en 7 días',
  'vacation.submitted':'Solicitud de vacaciones radicada','vacation.aprobada':'Vacaciones aprobadas','vacation.rechazada':'Vacaciones rechazadas','vacation.cancelada':'Vacaciones canceladas',
  'novelty.aprobada':'Novedad aprobada','novelty.rechazada':'Novedad rechazada','evaluation.published':'Resultado de evaluación publicado',
};
/** Synthetic or reserved addresses are never contacted. */
export function isUndeliverable(email:string|null|undefined){ return !email||/\.(invalid|test|example|localhost)$/i.test(email)||/@example\.(com|org|net)$/i.test(email)||/(^|[.@])(qa|sintetico)[.-]/i.test(email); }

export async function dispatchOutbox(){
  const provider=configuredProvider();
  if(!provider) return {ok:false as const,error:'No hay proveedor de correo configurado en el servidor. Los mensajes permanecen en la bandeja sin enviarse.'};
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:batch,error}=await supabaseAdmin.rpc('email_claim_batch',{_limit:25});
  if(error) return {ok:false as const,error:'No se pudo reservar el lote.'};
  let sent=0,skipped=0,failed=0;
  for(const m of batch??[]){
    const {data:u}=await supabaseAdmin.auth.admin.getUserById(m.recipient_id);
    const email=u?.user?.email;
    if(!email||isUndeliverable(email)){ await supabaseAdmin.rpc('email_mark',{_id:m.id,_status:'omitido',_error:'destinatario_sintetico_o_reservado'}); skipped++; continue; }
    const r=await provider.send({to:email,subject:SUBJECTS[m.event_code]??'Notificación AlfaRH',text:'Tienes una nueva notificación en AlfaRH. Ingresa a la aplicación para consultarla.',idempotencyKey:m.id});
    if(r.ok){ await supabaseAdmin.rpc('email_mark',{_id:m.id,_status:'enviado',_error:''}); sent++; }
    else { await supabaseAdmin.rpc('email_mark',{_id:m.id,_status:r.retry?'pendiente':'fallido',_error:r.error.slice(0,200)}); failed++; }
  }
  return {ok:true as const,sent,skipped,failed};
}
