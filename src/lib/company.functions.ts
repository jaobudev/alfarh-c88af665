import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { brandSchema,companyProfileSchema,catalogKind,catalogSchema,relationSchema,validBrandImage } from '@/domain/company';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

async function service(client:SupabaseClient<Database>){
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');
  await new CloudIdentityRepository(client).current();
  const {CloudCompanyRepository}=await import('@/infrastructure/company-repository.server');
  const {CompanyService}=await import('@/application/company-service');
  return new CompanyService(new CloudCompanyRepository(client));
}
/** Safe public projection for login and head tags; no account, contact, policy or employee data. */
export const loadPublicBrand=createServerFn({method:'GET'}).handler(async()=>{
  const {createClient}=await import('@supabase/supabase-js');
  const key=process.env['SUPABASE_PUBLISHABLE_KEY'];const url=process.env['SUPABASE_URL'];
  if(!key||!url)throw new Error('No se pudo cargar la identidad de la empresa.');
  const client=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{
    const headers=new Headers(init?.headers);if(key.startsWith('sb_')&&headers.get('Authorization')===`Bearer ${key}`)headers.delete('Authorization');headers.set('apikey',key);return fetch(input,{...init,headers});
  }}});
  const r=await client.rpc('company_public_brand');if(r.error)throw new Error('No se pudo cargar la empresa.');
  const brand=brandSchema.parse(r.data);
  const {privateStore}=await import('./modules.server');const store=await privateStore();
  async function image(path:string|null,mime:string|null){
    if(!path||!/^company-branding\/[0-9a-f-]+\.(png|jpg)$/.test(path)||!mime)return null;
    const bytes=await store.get(path);return bytes&&validBrandImage(bytes,mime)?`data:${mime};base64,${Buffer.from(bytes).toString('base64')}`:null;
  }
  const [logoUrl,faviconUrl]=await Promise.all([image(brand.logoPath,brand.logoMime),image(brand.faviconPath,brand.faviconMime)]);
  return {...brand,logoUrl,faviconUrl};
});
export const readCompany=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>(await service(context.supabase)).read());
export const saveCompany=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>companyProfileSchema.parse(v)).handler(async({data,context})=>(await service(context.supabase)).save(data));
export const saveCompanyCatalog=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({kind:catalogKind,input:catalogSchema}).parse(v)).handler(async({data,context})=>(await service(context.supabase)).saveCatalog(data.kind,data.input));
export const saveCompanyRelation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>relationSchema.parse(v)).handler(async({data,context})=>(await service(context.supabase)).saveRelation(data));
export const uploadBrandAsset=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({kind:z.enum(['logo','favicon']),mime:z.enum(['image/png','image/jpeg']),base64:z.string().max(2796204)}).parse(v)).handler(async({data,context})=>{
  await service(context.supabase);
  const bytes=Buffer.from(data.base64,'base64');if(!validBrandImage(bytes,data.mime))return {ok:false,error:'Imagen inválida. Solo PNG/JPG de hasta 2 MB.'};
  const prep=await context.supabase.rpc('company_asset_prepare',{_kind:data.kind,_mime:data.mime,_size:bytes.length});
  const parsed=z.object({ok:z.boolean(),error:z.string().optional(),id:z.string().optional(),path:z.string().optional()}).parse(prep.data);
  if(prep.error||!parsed.ok||!parsed.id||!parsed.path)return {ok:false,error:parsed.error??'No se autorizó la imagen.'};
  const {privateStore}=await import('./modules.server');const uploaded=await (await privateStore()).put(parsed.path,bytes,data.mime);
  const finish=await context.supabase.rpc('company_asset_finish',{_asset:parsed.id,_success:uploaded});
  if(finish.error)return {ok:false,error:'No se pudo activar la imagen.'};
  return z.object({ok:z.boolean(),error:z.string().optional()}).parse(finish.data);
});