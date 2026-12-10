<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Production routes use Cloud Auth and PostgreSQL use cases, never the reference in-memory store; this prevents demo identity/data fallbacks.
- Keep the reference store context isolated in src/store/context.ts and preserve its tests; historical regressions must remain reproducible without becoming production evidence.
- Protected screens live below _authenticated with client-only session validation; every server function independently validates the user and every database use case authorizes scope.
- Domain classes and repository contracts live in src/domain and src/application; server-only Cloud adapters implement those contracts to separate business logic from infrastructure.
- Return projected DTOs through authenticated createServerFn wrappers; load server-only adapters inside handlers to keep privileged code out of browser bundles.
- Database migrations own constraints, grants, deny-by-default RLS and transactional audit writes; fixed-search-path functions revoke PUBLIC/anon execution.
- Separate sensitive employee fields, roles, assignments, and technical audit from employee masters; table grants and record authorization prevent cross-role disclosure.
- Pending business decisions are nullable persisted records; data access requires either validated enterprise evidence or an integral, unrevoked synthetic-only academic exception, never a client flag.
- Provisioning is a trusted offline operator task with service-only RPC and secure credentials, never a public endpoint or editable metadata.
- Preserve document versions and workflow schema without opening policies before their use cases exist; private storage remains closed in Phase 1.
- Route metadata is unique to each content surface; no production route imports the reference AppShell or seed.

- Login goes only through the signIn server function (atomic lock reservation by normalized-identifier hash, generic error); direct Auth logins get no app session and therefore no data access.
- Session validity is decided by app_sessions bound to the JWT session_id (inactivity and absolute lifetime from approved decisions); never by client timers or JWT iat.
- Security step order is MFA (AAL2) before initial password change before workspace; password policy is read from business_decisions, never hardcoded.
- Account creation runs only via TI-authorized server functions; the single TI bootstrap requires either approved enterprise evidence or an active academic exception.
- M1 writes go through service-only core functions (m1_apply_employee, m1_import_core, m1_retire_core) wrapped by RRHH-checked RPCs; employees are never hard-deleted and employee_movements is append-only (only m1_qa_cleanup may remove QA- synthetic rows).
- Real employee records use only non-synthetic approved catalogs; PRUEBA/TEST catalog rows exist solely for the synthetic seed.
- M1 QA evidence runs via scripts/qa (QA- prefixed synthetic rows and temporary accounts, always cleaned up), never by approving activation evidence.

- M2–M6 use cases run through the whitelisted runModule operation map (src/lib/modules.functions.ts) calling SECURITY DEFINER RPCs; the browser never names a database function.
- Private files are read/written by server code with the admin storage client only after an authorizing RPC (m2_prepare_version / m2_authorize_download) succeeds; the bucket stays closed to direct access.
- Operations depending on an unapproved business decision return public.blocked(key); business decisions are recorded only via tr_record_decision with evidence, never security.*.

- Scheduled work lives in scheduled_jobs/job_runs (idempotent per day, disabled until its decisions are approved); never install a cron schedule with an unapproved calendar.
- E-mail goes only through email_outbox (deduped per notification, held until email.sender and channel approved); the dispatcher skips synthetic/reserved addresses and the provider adapter stays null until a verified domain exists.
- Confirmations and prompts use components/modules/dialogs (ask/confirmAsk), never window.confirm/prompt; decisions are entered through typed decisionFields forms, never raw JSON.
- Offline academic feeding uses service-only administrative tooling and seed_batches provenance, never fake Auth actors; it may run before activation only under the explicit authorization linked below, while all application gates remain unchanged.
- Academic evaluations and notifications without Auth accounts are segregated in academic_* tables and projected only through authorized DTOs; this prevents fictitious evaluator/recipient identities.
- Approved decision provenance: [04/12/2026 academic authorization](docs/DECISIONES-APROBADAS-2026-12-04.md); the linked document is the canonical authorization record, not an application access grant.

- SEG-02 hook SQL stays a non-applied candidate in docs/seg02/ until a supported hook registration exists; counting mode switches app→hook atomically to avoid double counters.
- Enterprise bootstrap requires activation_evidence carrying the SEG-02 SHA-256; academic bootstrap instead requires security.academic_exception active. Manifests stay outside the repo.
- While the academic exception is active, server/database guards allow only synthetic records and @alfarh.invalid identities; revocation closes sessions and jobs without closing SEG-02.
- Absence reports use explicit novelty_daily_hours for multi-day records and return not calculable when missing; changing dates or totals invalidates allocation to prevent inferred attendance.
- Academic identities resolve through the SQL predicate academic_identity_allowed (service_role only); the TI bootstrap email is stored only as a SHA-256 hash so it never reaches other users.
- Accounts: typed TI-only RPCs, atomic role replacement; guard self/TI targets before Auth admin calls.
- Academic paginated reads preserve provenance and evaluator scope; do not fabricate Auth actors when linking identities.
- Provisioning UI sends one account per call to keep completed credentials.
- MFA per role only via mfa_policy_roles() (fail closed); high-impact RPCs use mfa_step_up_ok().
