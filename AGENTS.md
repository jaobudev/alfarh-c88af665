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

## Project rules
- All app data lives in the in-memory store (`src/store/`, Context + reducer) seeded deterministically; never add a backend, Lovable Cloud, localStorage or sessionStorage — the client requires reset-on-reload demo behavior.
- Define the shared React store context in `src/store/context.ts`, separate from reducer/provider updates, so hot reload cannot split provider and consumer context identities; this module must not hold application state.
- Every state change goes through the reducer and appends an audit entry, so the transversal audit log stays complete.
- M1–M4 domain commands are validated in `src/store/hr-domain.ts` and dispatched through the root reducer; UI controls cannot bypass role, scope, validation, or audit rules.
- Versioned documents and workflow records use `state.hr`; legacy summary collections are updated together for dashboard compatibility, without duplicating employee master data.
- Audit summaries exclude free-text reasons, filenames and support content; novelty history keeps decisions but never clinical fields.
- HR views live in `src/components/hr/` and use shared design-system controls; leaf routes provide metadata and scope-checked entry points, including the unnested employee-detail route.
- M5–M6 and transversal commands use `suite-domain.ts` through the root reducer and keep versioned evaluations, controls and scheduling sources in `state.hr.suite`; shared report selectors are read-only and exports derive role-authorized rows before serialization.
- Absence hours are explicit dated M4 source values, never inferred from date spans; M6 uses employment dates and effective history for cutoff calculations and labels undocumented demo parameters as illustrative.
