# Tracklane

A self-hostable, Jira-style project management platform — boards, backlogs, sprints, roadmaps,
reports, docs, automation and a REST API — built with **Next.js 16**, **shadcn/ui**, **Prisma 7**
and **PostgreSQL**. Everything runs on free, open-source software.

> **Status:** All planned phases are done (Phase 10, AI, was dropped). See [the roadmap](#roadmap)
> and [docs/SECURITY.md](docs/SECURITY.md) before running it in production.

## Run it in GitHub Codespaces (recommended)

1. On GitHub, click **Code → Codespaces → Create codespace on main**.
2. Wait for setup to finish (first time ≈ 3–5 minutes). It installs dependencies, starts
   Postgres and Mailpit in Docker, runs migrations and seeds the database.
3. In the terminal run:

   ```bash
   pnpm dev
   ```

4. Open the **Ports** tab → port **3000** (Tracklane web). Port **8025** is the dev email inbox.
5. Sign in with the seeded demo account — **demo@tracklane.dev** / **tracklane-demo** (owner) or
   **priya@tracklane.dev** / **tracklane-demo** (member) — or create your own account. The demo workspace has a **Web Platform** Scrum project with an active sprint, a planned
   sprint and sample issues.
   Press **C** anywhere to create an issue.

Already have a codespace from an earlier phase? Pull and re-run setup — it adds new `.env` keys
(including a generated `BETTER_AUTH_SECRET`), applies migrations and re-seeds:

```bash
git pull && bash .devcontainer/setup.sh && pnpm dev
```

> Codespaces free quota (personal accounts): 120 core-hours/month ≈ 60 hours on the default
> 2-core machine. Stop the codespace when you're done (**Codespaces → Stop**).

## Run it on your own machine

Requirements: Node 22+, pnpm 10 (`corepack enable`), Docker.

```bash
cp .env.example .env   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install
pnpm db:up            # Postgres (pgvector), Mailpit
pnpm db:generate
pnpm db:migrate       # applies migrations
pnpm db:seed
pnpm dev              # web :3000, realtime :4001, worker
```

### Sign in with Google or GitHub

The buttons are always on the sign-in page; until a provider is configured, clicking it explains
how to enable it. Create a free OAuth app and put its keys in `.env`:

- **GitHub:** Settings → Developer settings → OAuth Apps. Callback URL
  `<APP_URL>/api/auth/callback/github`. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
- **Google:** console.cloud.google.com → APIs & Services → Credentials → OAuth client ID (web).
  Redirect URI `<APP_URL>/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`.

Restart the web app afterwards. "Sign in with SSO" is a placeholder: SAML/OIDC isn't built.

## Deploy it

One Linux server with Docker runs everything (Postgres, the app, realtime, the worker and Caddy
for HTTPS):

```bash
cp deploy/.env.example deploy/.env   # set DOMAIN, NEXT_PUBLIC_APP_URL, secrets, SMTP
docker compose -f deploy/docker-compose.yml up -d --build
```

Our own production runs on AWS EC2 with Jenkins: [docs/aws.md](docs/aws.md).
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) lists every environment variable and covers DNS,
updates, backups and other layouts.

## What's running

![One small EC2 server runs Caddy, the web app, realtime, the worker and PostgreSQL in Docker Compose. Jenkins on your laptop deploys to it, people sign in with email or GitHub, and it uses S3, SES, Secrets Manager and an IAM role at AWS.](docs/architecture.svg)

| Process               | Port | What it does                                                 |
| --------------------- | ---- | ------------------------------------------------------------ |
| `@tracklane/web`      | 3000 | Next.js app — UI, server actions and the REST API            |
| `@tracklane/realtime` | 4001 | socket.io server — live board updates and presence           |
| `@tracklane/worker`   | —    | pg-boss jobs — SLA timers, automation, emails, AI embeddings |
| Postgres + pgvector   | 5432 | Primary database                                             |
| Mailpit               | 8025 | Catches every outgoing email in development                  |

Health checks: `GET /api/health` (web) and `GET :4001/health` (realtime).

The browser never talks to port 4001 directly: the web app proxies `/api/realtime` to it, so
live updates work through Codespaces port forwarding with only port 3000 open. Notification
emails land in Mailpit (port 8025). Browser push needs the VAPID keys `setup.sh` writes to
`.env`; turn it on per browser under **Settings → My notifications**.

## Scripts

| Command                                 | Description                                      |
| --------------------------------------- | ------------------------------------------------ |
| `pnpm dev`                              | Start web, realtime and worker in watch mode     |
| `pnpm build`                            | Production build                                 |
| `pnpm lint` / `typecheck` / `test`      | Quality checks (run in CI on every push)         |
| `pnpm --filter @tracklane/web test:e2e` | Playwright end-to-end tests (after `pnpm build`) |
| `pnpm format`                           | Format everything with Prettier                  |
| `pnpm db:migrate`                       | Create/apply a migration after schema edits      |
| `pnpm db:studio`                        | Browse the database in Prisma Studio             |

## Project structure

```
apps/
  web/        Next.js app (routes, features, shared components, REST API)
  worker/     Background jobs (pg-boss)
  realtime/   socket.io (+ Hocuspocus for docs in Phase 9)
packages/
  core/       Shared domain constants, types, errors and pure helpers
  db/         Prisma schema, migrations, seed and the database client
  config/     Shared TypeScript and ESLint configuration
docs/         Architecture, conventions, TQL and security
```

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before adding features.

## Roadmap

| #   | Phase                       | Scope                                                                        |
| --- | --------------------------- | ---------------------------------------------------------------------------- |
| 0   | Foundation ✅               | Monorepo, tooling, dev container, CI, app shell, dark mode                   |
| 1   | Auth & workspaces ✅        | Sign-in, onboarding, members, roles                                          |
| 2   | Projects & issues ✅        | Projects, issue detail, comments, activity, labels, attachments              |
| 3   | Board & backlog ✅          | Drag-and-drop board, sprints, swimlanes, quick view, shortcuts               |
| 4   | Views & search ✅           | List view, saved views, TQL search, calendar, timeline, ⌘K                   |
| 5   | Workflow & fields ✅        | Workflow editor, approvals, custom fields, TQL functions, swimlanes          |
| 6   | Notifications & realtime ✅ | Inbox, mentions, email, push, live updates, presence, resolutions            |
| 7   | Reports & time ✅           | Burndown, velocity, CFD, dashboards, workload, timesheets, SLAs              |
| 8   | Planning tools ✅           | Releases, goals, automation, dependency graph, recurring issues              |
| 9   | Collaboration ✅            | Docs, diagrams as code, whiteboard, retros, planning poker                   |
| 10  | ~~AI~~ (dropped)            | Not planned                                                                  |
| 11  | API & public pages ✅       | REST API v1, webhooks, API docs, request portal, roadmap, status             |
| 12  | Hardening ✅                | Audit log, Google/GitHub sign-in, sessions, security headers, PWA, a11y, e2e |
