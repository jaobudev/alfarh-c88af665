import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal(''));
const filters=z.object({page:z.number().int().min(1),pageSize:z.union([z.literal(25),z.literal(200)]),from:date,to:date,action:z.string().max(80),category:z.enum(['','funcional','tecnico','error']),severity:z.enum(['','info','warning','error']),outcome:z.string().max(30)});
const logPage=z.object({ok:z.literal(true),total:z.number(),items:z.array(z.object({id:z.number(),action:z.string(),resource:z.string(),outcome:z.string(),at:z.string(),actor:z.string(),category:z.string(),severity:z.string(),correlation:z.string()}))});
async function read(client:SupabaseClient<Database>,data:z.infer<typeof filters>){
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(client).current();
  const r=await client.rpc('beta_log_rows',{_d:data});if(r.error)throw new Error('No se pudieron consultar los registros.');
  const allowed=z.object({ok:z.boolean(),error:z.string().optional()}).parse(r.data);if(!allowed.ok)throw new Error(allowed.error??'Registros exclusivos de TI.');return logPage.parse(r.data);
}
export const listLogs=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>filters.parse(v)).handler(async({data,context})=>read(context.supabase,data));
export const exportLogs=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>filters.parse(v)).handler(async({data,context})=>{
  const first=await read(context.supabase,{...data,page:1,pageSize:200});const rows=[...first.items];
  if(first.total>10000)throw new Error('Acota las fechas para exportar hasta 10.000 registros por archivo.');
  for(let page=2;rows.length<first.total;page++){const next=await read(context.supabase,{...data,page,pageSize:200});if(!next.items.length)break;rows.push(...next.items);}
  const {buildExport}=await import('./modules.server');return {name:'alfarh-registros.csv',base64:await buildExport('csv',{'Desde':data.from,'Hasta':data.to,'Clase':data.category,'Acción':data.action,'Generado':new Date().toISOString()},rows.map(r=>({'Fecha':r.at,'Actor':r.actor,'Acción':r.action,'Recurso':r.resource,'Resultado':r.outcome,'Clase':r.category,'Severidad':r.severity,'Correlación':r.correlation})))};
});