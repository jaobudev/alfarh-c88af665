import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { normalizeIdentifier, passwordPolicySchema } from '@/domain/security';
export function identifierHash(email:string){return createHash('sha256').update(normalizeIdentifier(email)).digest('hex');}
function keyFetch(key:string):typeof fetch{return (input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});};}
export function publicAuthClient(){
  const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
  if(!url||!key)throw new Error('Configuración de autenticación incompleta.');
  return createClient<Database>(url,key,{global:{fetch:keyFetch(key)},auth:{persistSession:false,autoRefreshToken:false,storage:undefined}});
}
export async function admin(){return (await import('@/integrations/supabase/client.server')).supabaseAdmin;}
export async function approvedPasswordPolicy(){
  const db=await admin();
  const {data,error}=await db.from('business_decisions').select('status,value').eq('key','security.password_policy').single();
  if(error||data.status!=='approved')throw new Error('Política de contraseña no aprobada.');
  return passwordPolicySchema.parse(data.value);
}
export function temporaryPassword(minimumLength:number){return randomBytes(Math.max(24,minimumLength)).toString('base64url');}
export function sessionIdFromToken(token:string):string|null{
  try{const payload=JSON.parse(Buffer.from(token.split('.')[1]??'','base64url').toString('utf8')) as {session_id?:unknown};return typeof payload.session_id==='string'?payload.session_id:null;}catch{return null;}
}
