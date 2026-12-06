import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {templateDraft,templateList} from '@/domain/document-templates';
import {DocumentTemplateService} from '@/application/document-template-service';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/integrations/supabase/types';
async function service(client:SupabaseClient<Database>){
 const {moduleService}=await import('./modules.server');const rpc=await moduleService(client);
 return new DocumentTemplateService({
  async list(){const r=await rpc.run('beta_template_list',{});if(!r.ok)throw new Error(r.error??'No se pudieron consultar las plantillas.');return templateList.parse(r).items;},
  async save(draft){const r=z.object({ok:z.boolean(),error:z.string().optional(),revision:z.number().optional()}).parse(await rpc.run('beta_template_save',{_d:draft}));return {ok:r.ok,...(r.error===undefined?{}:{error:r.error}),...(r.revision===undefined?{}:{revision:r.revision})};}
 });
}
export const listTemplates=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>(await service(context.supabase)).list());
export const saveTemplate=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>templateDraft.parse(d)).handler(async({context,data})=>(await service(context.supabase)).save(data));
