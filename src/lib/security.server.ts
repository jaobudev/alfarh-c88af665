import { createHash, randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

export type AccessGate='academic'|'enterprise'|'blocked';
/** Server mirror of the database gate. It fails closed and never treats a client flag as authorization. */
export async function accessGate(db:SupabaseClient<Database>):Promise<AccessGate>{
  const [decisions,nonSynthetic]=await Promise.all([
    db.from('business_decisions').select('key,status,value').in('key',['security.activation_evidence','security.academic_exception']),
    db.from('employees').select('id',{count:'exact',head:true}).eq('synthetic',false),
  ]);
  if(decisions.error||nonSynthetic.error)return 'blocked';
  const rows=decisions.data??[];
  if(rows.some(d=>d.key==='security.activation_evidence'&&d.status==='approved'))return 'enterprise';
  const exception=rows.find(d=>d.key==='security.academic_exception'&&d.status==='approved');
  const value=exception?.value as Record<string,unknown>|null|undefined;
  const active=Boolean(exception&&value&&value['scope']==='academic_synthetic_only'&&value['riskAccepted']===true&&value['seg02Status']==='open'&&value['syntheticOnly']===true&&(value['revokedAt']===null||value['revokedAt']===undefined));
  return active&&(nonSynthetic.count??0)===0?'academic':'blocked';
}

/** Manifest without secrets: 3 non-TI role accounts plus one account per active synthetic employee. */
export async function buildAcademicAccountManifest(db:SupabaseClient<Database>){
  const {data,error}=await db.from('employees').select('id,code,status,synthetic,manager_employee_id').eq('status','activo').eq('synthetic',true).order('code');
  if(error||!data)throw new Error('No se pudo preparar el manifiesto.');
  if(data.length!==190)throw new Error('El manifiesto académico exige exactamente 190 empleados activos sintéticos.');
  const jefe=data.find(e=>e.code==='ALFA-176');
  if(!jefe)throw new Error('Falta la ficha sintética ALFA-176 autorizada para Jefatura.');
  const teamSize=data.filter(e=>e.manager_employee_id===jefe.id).length;
  if(teamSize!==14)throw new Error('El alcance autorizado de ALFA-176 debe conservar 14 subordinados activos.');
  const entries=[
    {email:'rrhh@alfarh.invalid',role:'rrhh' as const,employeeCode:null,displayName:'Recursos Humanos'},
    {email:'jefatura@alfarh.invalid',role:'jefe' as const,employeeCode:jefe.code,displayName:'Jefatura ALFA-176'},
    {email:'direccion@alfarh.invalid',role:'direccion' as const,employeeCode:null,displayName:'Dirección'},
    ...data.map(e=>({email:`empleado.${e.code.toLowerCase()}@alfarh.invalid`,role:'empleado' as const,employeeCode:e.code,displayName:`Empleado ${e.code}`})),
  ];
  if(entries.length!==193)throw new Error('El manifiesto no tiene las 193 identidades esperadas.');
  return {entries,teamSize};
}
