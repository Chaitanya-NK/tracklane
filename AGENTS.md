# Notes for AI coding agents

- Read `docs/ARCHITECTURE.md` first; follow its folder layout and server layering.
- Next.js here is v16 with Cache Components and typed routes. Check
  `apps/web/node_modules/next/dist/docs/` before using framework APIs.
- One `.env` at the repo root. Never commit secrets.
- Before committing, run: `pnpm format && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
- Commits follow Conventional Commits with scopes: repo, web, worker, realtime, db, core, email, config,
  ci, docs, deps.
- UI components come from Kinetic UI (`@kineticui/ui`). Import them only from
  `@/components/ui/<name>`, which re-exports or adapts them; see "UI components" in
  `docs/ARCHITECTURE.md`. For a new component, add a file there that re-exports the Kinetic part.
  Kinetic's `accent` and `muted` aren't shadcn's: use `bg-surface-raised` for a subtle background.
