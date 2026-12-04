/**
 * Offline operator tool (AlfaRH). Never import from src/. Sends no email. Prints no secrets.
 *
 *   manifest <out.json>                  Builds the identity manifest from data (no passwords) outside the repo.
 *   check    <manifest.json>             Read-only reconciliation: duplicates by email/employee/role, counts only.
 *   bootstrap-ti <manifest.json> <seg02-evidence-file> <private-out.json>
 *                                        Creates ONLY the first TI account. Every other account is created
 *                                        later by TI in the app (provisionAccount) with MFA + initial change.
 *
 * Gates for bootstrap (all must hold; otherwise nothing is created):
 *  1. business_decisions 'security.activation_evidence' status = approved;
 *  2. its value.seg02EvidenceSha256 equals the SHA-256 of the operator-supplied SEG-02 evidence file
 *     (explicit SEG-02 check: an approval without directed SEG-02 evidence does not unlock creation);
 *  3. 'security.password_policy' approved; 4. no profile holds role 'ti' yet (bootstrap runs once).
 * Required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (secure operator environment only).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

const roleEnum = z.enum(['ti', 'rrhh', 'jefe', 'direccion', 'empleado']);
const entry = z.object({
  email: z.string().email().refine((v) => v.endsWith('@alfarh.invalid'), 'Synthetic accounts only'),
  role: roleEnum, employeeCode: z.string().nullable(), displayName: z.string().min(1).max(160),
});
const manifestSchema = z.array(entry);
type Entry = z.infer<typeof entry>;

const fail = (msg: string): never => { throw new Error(msg); };
const outsideRepo = (p: string) => {
  const abs = resolve(p);
  if (abs.startsWith(resolve(process.cwd()))) fail('Output must be outside the repository.');
  if (!abs.startsWith('/tmp/') && !abs.startsWith('/mnt/documents/.lovable/') && !process.env['ALFARH_PRIVATE_DIR']?.length) fail('Use an operator-private directory.');
  return abs;
};

function adminClient(): SupabaseClient {
  const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !key) fail('Operator environment missing.');
  return createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const h = new Headers(init?.headers); if (key!.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization');
    h.set('apikey', key!); return fetch(input, { ...init, headers: h }); } } });
}

async function buildManifest(db: SupabaseClient, out: string) {
  const { data, error } = await db.from('employees').select('id,code,status,manager_employee_id').order('code');
  if (error || !data) fail('Cannot read employees.');
  const active = data!.filter((e) => e.status === 'activo');
  const teams = new Map<string, number>();
  for (const e of active) if (e.manager_employee_id) teams.set(e.manager_employee_id, (teams.get(e.manager_employee_id) ?? 0) + 1);
  // Jefatura: active manager with the smallest active team (least data exposure); deterministic by code.
  const managers = active.filter((e) => teams.has(e.id)).sort((a, b) => (teams.get(a.id)! - teams.get(b.id)!) || a.code.localeCompare(b.code));
  const jefe = managers[0] ?? fail('No active manager with active subordinates; resolve hierarchy first.');
  const rows: Entry[] = [
    { email: 'admin.ti@alfarh.invalid', role: 'ti', employeeCode: null, displayName: 'Administración TI' },
    { email: 'rrhh@alfarh.invalid', role: 'rrhh', employeeCode: null, displayName: 'Recursos Humanos' },
    { email: 'jefatura@alfarh.invalid', role: 'jefe', employeeCode: jefe!.code, displayName: 'Jefatura' },
    { email: 'direccion@alfarh.invalid', role: 'direccion', employeeCode: null, displayName: 'Dirección' },
    ...active.map((e) => ({ email: `empleado.${e.code.toLowerCase()}@alfarh.invalid`, role: 'empleado' as const, employeeCode: e.code, displayName: `Empleado ${e.code}` })),
  ];
  await writeFile(outsideRepo(out), JSON.stringify(manifestSchema.parse(rows), null, 2), { mode: 0o600, flag: 'wx' });
  console.info(`Manifest: ${rows.length} identities (4 profiles + ${active.length} employees). Jefatura team size: ${teams.get(jefe!.id)}.`);
}

async function reconcile(db: SupabaseClient, manifest: Entry[]) {
  const emails = new Set<string>(); const pairs = new Set<string>(); let dup = 0;
  for (const m of manifest) { const k = `${m.role}:${m.employeeCode ?? '-'}`; if (emails.has(m.email) || pairs.has(k)) dup++; emails.add(m.email); pairs.add(k); }
  const roles = await db.from('user_roles').select('role,user_id'); const profiles = await db.from('profiles').select('id,employee_id');
  if (roles.error || profiles.error) fail('Cannot verify existing identities.');
  return { manifestDuplicates: dup, existingProfiles: profiles.data!.length, existingTi: roles.data!.filter((r) => r.role === 'ti').length };
}

async function gate(db: SupabaseClient, seg02File: string) {
  const ev = await db.from('business_decisions').select('status,value').eq('key', 'security.activation_evidence').single();
  if (ev.error || ev.data?.status !== 'approved') fail('security.activation_evidence not approved; nothing created.');
  const digest = createHash('sha256').update(await readFile(seg02File)).digest('hex');
  const expected = z.object({ seg02EvidenceSha256: z.string().regex(/^[0-9a-f]{64}$/) }).safeParse(ev.data!.value);
  if (!expected.success || expected.data.seg02EvidenceSha256 !== digest) fail('SEG-02 evidence not linked to the approved activation evidence; nothing created.');
  const pol = await db.from('business_decisions').select('status,value').eq('key', 'security.password_policy').single();
  if (pol.error || pol.data?.status !== 'approved') fail('Password policy approval required.');
  return z.object({ minimumLength: z.number().int().min(1).max(256) }).passthrough().parse(pol.data!.value);
}

async function bootstrapTi(db: SupabaseClient, manifest: Entry[], seg02File: string, out: string) {
  const policy = await gate(db, seg02File);
  const state = await reconcile(db, manifest);
  if (state.manifestDuplicates) fail('Manifest has duplicates.');
  if (state.existingTi > 0) fail('A TI identity already exists; bootstrap is single-use. Use the in-app TI flow.');
  const ti = manifest.filter((m) => m.role === 'ti');
  if (ti.length !== 1) fail('Manifest must contain exactly one TI identity.');
  const target = outsideRepo(out);
  await writeFile(target, '[]', { mode: 0o600, flag: 'wx' }); // reserved before any account exists
  const password = randomBytes(Math.max(32, policy.minimumLength)).toString('base64url'); // >= approved minimum, no composition rules added
  const created = await db.auth.admin.createUser({ email: ti[0]!.email, password, email_confirm: true });
  if (created.error || !created.data.user) fail('TI account creation failed (may already exist by email); reconcile privately.');
  const userId = created.data.user!.id;
  await writeFile(target, JSON.stringify([{ email: ti[0]!.email, password, userId, provisioned: false }], null, 2), { mode: 0o600 });
  const linked = await db.rpc('provision_identity', { _user_id: userId, _role: 'ti', _employee_id: null, _display_name: ti[0]!.displayName });
  if (linked.error) { await db.auth.admin.deleteUser(userId); await writeFile(target, '[]', { mode: 0o600 }); fail('Identity link failed; account rolled back.'); }
  await writeFile(target, JSON.stringify([{ email: ti[0]!.email, password, userId, provisioned: true, note: 'Deliver once, then delete. MFA and initial change are mandatory at first sign-in.' }], null, 2), { mode: 0o600 });
  console.info('TI bootstrap complete. Credential stored only in the private 0600 file.');
}

async function main() {
  const [cmd, a, b, c] = process.argv.slice(2); const db = adminClient();
  if (cmd === 'manifest' && a) return buildManifest(db, a);
  const manifest = a ? manifestSchema.parse(JSON.parse(await readFile(a, 'utf8'))) : fail('Manifest path required.');
  if (cmd === 'check') return console.info(JSON.stringify(await reconcile(db, manifest!)));
  if (cmd === 'bootstrap-ti' && b && c) return bootstrapTi(db, manifest!, b, c);
  fail('Unknown command.');
}
main().catch((e: unknown) => { console.error(`Stopped: ${e instanceof Error ? e.message : 'error'} No secrets printed.`); process.exitCode = 1; });
