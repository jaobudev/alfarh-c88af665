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
- Every state change goes through the reducer and appends an audit entry, so the transversal audit log stays complete.
