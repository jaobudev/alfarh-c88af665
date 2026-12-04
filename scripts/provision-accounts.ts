/**
 * Offline operator tool (AlfaRH). Never import from src/. Sends no email. Prints no secrets.
 *
 *   manifest <out.json>                         Builds 194 identities without passwords outside the repo.
 *   check    <manifest.json>                    Read-only reconciliation; counts only.
 *   bootstrap-ti <manifest.json> <seg02-evidence-file|-> <private-out.json>
 *                                               Creates ONLY the first TI account when a secure operator-private
 *                                               output is available. Other accounts are created by TI in the app.
 *   link-ti <manifest.json> <auth-user-id> <seg02-evidence-file|->
 *                                               Links a TI account manually created by the owner; no password is read,
 *                                               changed, stored or printed. Use the administrative supported alternative.
 *
 * Gates (fail closed):
 *  - Enterprise: approved security.activation_evidence whose SHA-256 matches real SEG-02 evidence; or
 *  - Academic: approved, integral and unrevoked security.academic_exception, with zero non-synthetic employees.
 * In both cases security.password_policy must be approved and no TI role may already exist.
 * Required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (secure operator environment only).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

const roleEnum=z.enum(['ti','rrhh','jefe','direccion','empleado']);
const entry=z.object({
  email:z.string().email().refine(v=>v.endsWith('@alfarh.invalid'),'Synthetic accounts only'),
  role:roleEnum,
  employeeCode:z.string().nullable(),
  displayName:z.string().min(1).max(160),
});
const manifestSchema=z.array(entry).length(194);
type Entry=z.infer<typeof entry>;

const fail=(msg:string):never=>{throw new Error(msg);};
const outsideRepo=(p:string)=>{
  const abs=resolve(p);
  if(abs.startsWith(resolve(process.cwd())))fail('Output must be outside the repository.');
  if(!abs.startsWith('/tmp/')&&!abs.startsWith('/mnt/documents/.lovable/')&&!process.env['ALFARH_PRIVATE_DIR']?.length)fail('Use an operator-private directory.');
  return abs;
};

function adminClient():SupabaseClient{
  const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if(!url||!key)fail('Operator environment missing.');
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{
    const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');
    h.set('apikey',key);return fetch(input,{...init,headers:h});
  }}});
}

async function buildManifest(db:SupabaseClient,out:string){
  const {data,error}=await db.from('employees').select('id,code,status,synthetic,manager_employee_id').eq('synthetic',true).order('code');
  if(error||!data)fail('Cannot read employees.');
  const active=data.filter(e=>e.status==='activo');
  if(data.length!==200||active.length!==190)fail('Expected 200 synthetic employees and 190 active.');
  const jefe=active.find(e=>e.code==='ALFA-176')??fail('ALFA-176 is required by the academic authorization.');
  const teamSize=active.filter(e=>e.manager_employee_id===jefe.id).length;
  if(teamSize!==14)fail('ALFA-176 must retain exactly 14 active subordinates.');
  const rows:Entry[]=[
    {email:'admin.ti@alfarh.invalid',role:'ti',employeeCode:null,displayName:'Administración TI'},
    {email:'rrhh@alfarh.invalid',role:'rrhh',employeeCode:null,displayName:'Recursos Humanos'},
    {email:'jefatura@alfarh.invalid',role:'jefe',employeeCode:jefe.code,displayName:'Jefatura ALFA-176'},
    {email:'direccion@alfarh.invalid',role:'direccion',employeeCode:null,displayName:'Dirección'},
    ...active.map(e=>({email:`empleado.${e.code.toLowerCase()}@alfarh.invalid`,role:'empleado' as const,employeeCode:e.code,displayName:`Empleado ${e.code}`})),
  ];
  const parsed=manifestSchema.parse(rows);
  await writeFile(outsideRepo(out),JSON.stringify(parsed,null,2),{mode:0o600,flag:'wx'});
  console.info(`Manifest: ${parsed.length} identities (1 TI + 3 privileged/other + ${active.length} employees). ALFA-176 team: ${teamSize}.`);
}

async function reconcile(db:SupabaseClient,manifest:Entry[]){
  const emails=new Set<string>();const pairs=new Set<string>();let dup=0;
  for(const m of manifest){const k=`${m.role}:${m.employeeCode??'-'}`;if(emails.has(m.email)||pairs.has(k))dup++;emails.add(m.email);pairs.add(k);}
  const [roles,profiles,nonSynthetic]=await Promise.all([
    db.from('user_roles').select('role,user_id'),
    db.from('profiles').select('id,employee_id,must_change_password,access_enabled'),
    db.from('employees').select('id',{count:'exact',head:true}).eq('synthetic',false),
  ]);
  if(roles.error||profiles.error||nonSynthetic.error)fail('Cannot verify existing identities.');
  return {manifestIdentities:manifest.length,manifestDuplicates:dup,existingProfiles:profiles.data.length,existingRoleAssignments:roles.data.length,existingTi:roles.data.filter(r=>r.role==='ti').length,mustChangePassword:profiles.data.filter(p=>p.must_change_password).length,nonSyntheticEmployees:nonSynthetic.count??0};
}

async function gate(db:SupabaseClient,seg02File:string){
  const pol=await db.from('business_decisions').select('status,value').eq('key','security.password_policy').single();
  if(pol.error||pol.data?.status!=='approved')fail('Password policy approval required.');
  const policy=z.object({minimumLength:z.number().int().min(1).max(256)}).passthrough().parse(pol.data.value);
  const {data,error}=await db.from('business_decisions').select('key,status,value').in('key',['security.activation_evidence','security.academic_exception']);
  if(error)fail('Cannot verify activation gates.');
  const enterprise=(data??[]).find(d=>d.key==='security.activation_evidence'&&d.status==='approved');
  if(enterprise){
    if(seg02File==='-')fail('Enterprise bootstrap requires the real SEG-02 evidence file.');
    const digest=createHash('sha256').update(await readFile(seg02File)).digest('hex');
    const expected=z.object({seg02EvidenceSha256:z.string().regex(/^[0-9a-f]{64}$/)}).safeParse(enterprise.value);
    if(!expected.success||expected.data.seg02EvidenceSha256!==digest)fail('SEG-02 evidence does not match; nothing created.');
    return {policy,basis:'enterprise' as const};
  }
  const academic=(data??[]).find(d=>d.key==='security.academic_exception'&&d.status==='approved');
  const parsed=z.object({scope:z.literal('academic_synthetic_only'),riskAccepted:z.literal(true),seg02Status:z.literal('open'),syntheticOnly:z.literal(true),revokedAt:z.null().optional()}).safeParse(academic?.value);
  if(!parsed.success)fail('No active academic exception; nothing created.');
  const nonSynthetic=await db.from('employees').select('id',{count:'exact',head:true}).eq('synthetic',false);
  if(nonSynthetic.error||(nonSynthetic.count??0)!==0)fail('Non-synthetic employees block academic provisioning.');
  return {policy,basis:'academic' as const};
}

async function bootstrapTi(db:SupabaseClient,manifest:Entry[],seg02File:string,out:string){
  const {policy,basis}=await gate(db,seg02File);
  if(basis==='academic')fail('Academic TI bootstrap is manual-only: the owner creates the single authorized TI address in Cloud Users and links it in the app.');
  const state=await reconcile(db,manifest);
  if(state.manifestDuplicates)fail('Manifest has duplicates.');
  if(state.existingTi>0)fail('A TI identity already exists; bootstrap is single-use. Use the in-app TI flow.');
  const ti=manifest.filter(m=>m.role==='ti');
  if(ti.length!==1)fail('Manifest must contain exactly one TI identity.');
  const target=outsideRepo(out);
  await writeFile(target,'[]',{mode:0o600,flag:'wx'});
  const password=randomBytes(Math.max(32,policy.minimumLength)).toString('base64url');
  const created=await db.auth.admin.createUser({email:ti[0]!.email,password,email_confirm:true});
  if(created.error||!created.data.user)fail('TI account creation failed (may already exist by email); reconcile privately.');
  const userId=created.data.user.id;
  await writeFile(target,JSON.stringify([{email:ti[0]!.email,password,userId,provisioned:false}],null,2),{mode:0o600});
  const linked=await db.rpc('provision_identity',{_user_id:userId,_role:'ti',_employee_id:null,_display_name:ti[0]!.displayName});
  if(linked.error){await db.auth.admin.deleteUser(userId);await writeFile(target,'[]',{mode:0o600});fail('Identity link failed; account rolled back.');}
  await writeFile(target,JSON.stringify([{email:ti[0]!.email,password,userId,provisioned:true,note:'Deliver once through a verified private operator channel, then delete. MFA and initial change are mandatory.'}],null,2),{mode:0o600});
  console.info('TI bootstrap complete. Credential stored only in the operator-private 0600 file.');
}

async function linkTi(db:SupabaseClient,manifest:Entry[],userId:string,seg02File:string){
  await gate(db,seg02File);
  const state=await reconcile(db,manifest);
  if(state.existingTi>0)fail('A TI identity already exists; link is single-use.');
  const ti=manifest.find(m=>m.role==='ti')??fail('TI manifest entry missing.');
  const user=await db.auth.admin.getUserById(userId);
  if(user.error||!user.data.user||user.data.user.email?.toLowerCase()!==ti.email)fail('The manually created Auth identity does not match the TI manifest.');
  const linked=await db.rpc('provision_identity',{_user_id:userId,_role:'ti',_employee_id:null,_display_name:ti.displayName});
  if(linked.error)fail('Identity link failed. The owner retains the manually chosen password; reconcile without sharing it.');
  console.info('TI identity linked without reading, changing or printing its password.');
}

async function main(){
  const [cmd,a,b,c]=process.argv.slice(2);const db=adminClient();
  if(cmd==='manifest'&&a)return buildManifest(db,a);
  const manifest=a?manifestSchema.parse(JSON.parse(await readFile(a,'utf8'))):fail('Manifest path required.');
  if(cmd==='check')return console.info(JSON.stringify(await reconcile(db,manifest)));
  if(cmd==='bootstrap-ti'&&b&&c)return bootstrapTi(db,manifest,b,c);
  if(cmd==='link-ti'&&b&&c)return linkTi(db,manifest,b,c);
  fail('Unknown command.');
}
main().catch((e:unknown)=>{console.error(`Stopped: ${e instanceof Error?e.message:'error'} No secrets printed.`);process.exitCode=1;});
