import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {submissionInput,submissionRow} from '@/domain/document-submission';
import {DocumentSubmissionService} from '@/application/document-submission-service';
export const receiveSubmission=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>submissionInput.parse(d)).handler(async({data,context})=>{
 const {moduleService,privateStore}=await import('./modules.server');const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {createHash}=await import('node:crypto');
 const session=z.string().uuid().parse(context.claims.session_id);
 const bytes=Buffer.from(data.base64,'base64');const sha=createHash('sha256').update(bytes).digest('hex');const rpc=await moduleService(context.supabase);
 const service=new DocumentSubmissionService({
  async prepare(input,size,hash){const r=z.object({ok:z.boolean(),error:z.string().optional(),id:z.string().optional(),path:z.string().optional(),state:z.string().optional()}).parse(await rpc.run('beta_submission_prepare',{_key:input.key,_kind:input.kind,_resource:input.resourceId,_name:input.name,_observations:input.observations,_size:size,_sha:hash}));return {ok:r.ok,...(r.error===undefined?{}:{error:r.error}),...(r.id===undefined?{}:{id:r.id}),...(r.path===undefined?{}:{path:r.path}),...(r.state===undefined?{}:{state:r.state})};},
  async finish(id,hash,success){
   const r=await (supabaseAdmin.rpc as unknown as (n:string,a:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>)('beta_submission_finish',{_id:id,_actor:context.userId,_session:session,_sha:hash,_success:success});
   if(r.error)return {ok:false,error:'No se pudo confirmar el archivo. Reintenta con el mismo archivo.'};const parsed=z.object({ok:z.boolean(),error:z.string().optional()}).parse(r.data);return {ok:parsed.ok,...(parsed.error===undefined?{}:{error:parsed.error})};
  }
 },await privateStore());
 return service.receive(data,bytes,sha);
});
export const listSubmissions=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({page:z.number().int().min(1).max(10000),state:z.enum(['','recibido','aceptado','rechazado','fallido','pendiente'])}).parse(d)).handler(async({data,context})=>{
 const {moduleService}=await import('./modules.server');const r=await (await moduleService(context.supabase)).run('beta_submission_list',{_page:data.page,_state:data.state});if(!r.ok)throw new Error(r.error??'No autorizado.');return z.object({ok:z.literal(true),total:z.number(),items:z.array(submissionRow)}).parse(r);
});
export const readSubmission=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const {moduleService,privateStore}=await import('./modules.server');const r=await (await moduleService(context.supabase)).run('beta_submission_download',{_id:data.id});
 if(!r.ok)return {ok:false as const,error:r.error??'No autorizado.'};const path=String(r['path']);if(!/^submissions\/[0-9a-f-]+\/[0-9a-f-]+\.pdf$/.test(path))return {ok:false as const,error:'Ruta inválida.'};
 const bytes=await (await privateStore()).get(path);if(!bytes)return {ok:false as const,error:'Archivo no disponible.'};return {ok:true as const,name:String(r['name']),base64:Buffer.from(bytes).toString('base64')};
});
export const reviewSubmission=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid(),accept:z.boolean(),reason:z.string().trim().min(10).max(500)}).parse(d)).handler(async({data,context})=>{
 const {moduleService}=await import('./modules.server');return z.object({ok:z.boolean(),error:z.string().optional(),versionId:z.string().uuid().optional()}).parse(await (await moduleService(context.supabase)).run('beta_submission_review',{_id:data.id,_accept:data.accept,_reason:data.reason}));
});
