/** Offline operator tool. Never import from src/. No email is sent. */
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { readFile,writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const schema=z.array(z.object({email:z.string().email().refine(v=>v.endsWith('@alfarh.invalid'),'Synthetic accounts only'),role:z.enum(['ti','rrhh','jefe','direccion','empleado']),employeeCode:z.string().nullable(),displayName:z.string().min(1).max(160)}));
async function main(){
 const [manifestPath,outputPath]=process.argv.slice(2);
 const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_SERVICE_ROLE_KEY'];
 if(!manifestPath||!outputPath||!url||!key)throw new Error('Require operator env, manifest and private output path.');
 if(!outputPath.startsWith('/tmp/')&&!outputPath.startsWith('/mnt/documents/.lovable/'))throw new Error('Output must be outside repository in an operator-private directory.');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
 const decision=await client.from('business_decisions').select('status,value').eq('key','security.password_policy').single();
 if(decision.error||decision.data?.status!=='approved')throw new Error('Password policy approval required; no accounts created.');
 const policy=z.object({minimumLength:z.number().int().min(1).max(256),requiredCharacters:z.array(z.enum(['lower','upper','digit','symbol']))}).parse(decision.data.value);
 const manifest=schema.parse(await readFile(manifestPath,'utf8').then(JSON.parse));
 // Exclusive private file is reserved before any account exists; credentials never go to stdout.
 await writeFile(outputPath,'[]',{mode:0o600,flag:'wx'});
 const credentials:object[]=[];
 for(const account of manifest){
  const prior=await client.from('profiles').select('id').eq('display_name',account.displayName);
  if(prior.error||prior.data.length)throw new Error('Identity already exists or cannot be verified; stop and reconcile securely.');
  let employeeId:string|null=null;
  if(account.employeeCode){const employee=await client.from('employees').select('id,status').eq('code',account.employeeCode).single();if(employee.error||employee.data.status!=='activo')throw new Error('Active employee not found.');employeeId=employee.data.id;}
  // Technical entropy is not the business policy; every generated secret also satisfies the approved policy.
  const password='Aa9!'+randomBytes(Math.max(48,policy.minimumLength)).toString('base64url');
  const created=await client.auth.admin.createUser({email:account.email,password,email_confirm:true});
  if(created.error||!created.data.user)throw new Error('Account creation failed; see private operator audit.');
  credentials.push({email:account.email,password,userId:created.data.user.id,employeeCode:account.employeeCode,role:account.role,provisioned:false});
  await writeFile(outputPath,JSON.stringify(credentials,null,2),{mode:0o600});
  const provision=await client.rpc('provision_identity',{_user_id:created.data.user.id,_role:account.role,_employee_id:employeeId,_display_name:account.displayName});
  if(provision.error)throw new Error('Identity link failed. Credentials retained privately for reconciliation.');
  const saved=credentials.at(-1);if(saved&&typeof saved==='object')Object.assign(saved,{provisioned:true});
  await writeFile(outputPath,JSON.stringify(credentials,null,2),{mode:0o600});
 }
 console.info('Provisioning complete. Credentials saved only in the private operator file; data access remains disabled.');
}
main().catch(()=>{console.error('Provisioning stopped. Review approvals and private delivery file; no secrets printed.');process.exitCode=1;});
