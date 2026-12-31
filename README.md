# Tracklane

A self-hostable, Jira-style project tracker: boards, backlogs, sprints, roadmaps, reports, docs,
automation and a REST API. Built with **Next.js 16**, **shadcn/ui**, **Prisma 7** and
**PostgreSQL**, on free, open-source software only.

**Live:** [tracklane.chaitanya-nk.com](https://tracklane.chaitanya-nk.com) ·
**Releases:** [GitHub Releases](https://github.com/Chaitanya-NK/tracklane/releases) ·
**API docs:** [/developers](https://tracklane.chaitanya-nk.com/developers)

A personal project: every planned phase is built and running in production on one small AWS
server. See [what's not built](#whats-not-built) and [docs/SECURITY.md](docs/SECURITY.md) before
you run it for anyone else.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
  <img alt="The sprint board of the demo project" src="docs/images/board.webp">
</picture>

| Issue                                 | Reports                                      |
| ------------------------------------- | -------------------------------------------- |
| ![Issue page](docs/images/issue.webp) | ![Burndown report](docs/images/reports.webp) |

## Features

- **Issues:** epics, stories, tasks, bugs and subtasks; custom types and fields; comments with
  mentions, attachments, links, watchers, flags and full history.
- **Planning:** drag-and-drop board with swimlanes and WIP limits, backlog, sprints, releases,
  goals, timeline, calendar, dependency graph and recurring issues.
- **Search:** TQL, a JQL-like query language ([docs/TQL.md](docs/TQL.md)), saved filters with
  digests, and a ⌘K command palette.
- **Workflow:** a workflow editor with approvals, resolutions, SLAs and rule-based automation.
- **Reports:** burndown, velocity, cumulative flow, sprint reports, workload, timesheets and
  dashboards.
- **Collaboration:** Markdown docs with version history and Mermaid diagrams, whiteboards
  (Excalidraw), retros and planning poker.
- **Live:** updates and presence over WebSocket, an inbox, email and browser push.
- **Integrations:** REST API v1 with tokens and an OpenAPI description, signed webhooks, Slack
  messages, a public request portal, roadmap and status page.
- **Accounts:** email, GitHub or Google sign-in, workspaces with roles, sessions and an audit log.
  Light and dark themes, an installable app, keyboard shortcuts (press **C** to create an
  issue), WCAG AA colours.

## Try it

### In GitHub Codespaces (easiest)

1. On GitHub, click **Code → Codespaces → Create codespace on main**.
2. Wait for setup (3–5 minutes the first time). It installs dependencies, starts Postgres and
   Mailpit in Docker, runs migrations and seeds a demo workspace.
3. Run `pnpm dev`, then open port **3000** in the **Ports** tab. Port **8025** is the email inbox.
4. Sign in as **demo@tracklane.dev** (owner) or **priya@tracklane.dev** (member), both with
   password **tracklane-demo**. The demo has a Scrum project with an active sprint, a planned
   sprint, releases and sample issues.

Coming back to an older codespace? `git pull && bash .devcontainer/setup.sh && pnpm dev` adds new
`.env` keys, applies migrations and re-seeds. Stop the codespace when you're done: the free quota
is about 60 hours a month on the default machine.

### On your own machine

Needs Node 22+, pnpm 10 (`corepack enable`) and Docker.

```bash
cp .env.example .env  # set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm install
pnpm db:up            # Postgres (pgvector) and Mailpit
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev              # web :3000, realtime :4001, worker
```

### Sign in with GitHub or Google

The buttons are always on the sign-in page. Until a provider is set up, clicking one explains
how. Create a free OAuth app, put its keys in `.env` and restart the web app:

- **GitHub:** Settings → Developer settings → OAuth Apps. Callback URL
  `<APP_URL>/api/auth/callback/github`. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
- **Google:** console.cloud.google.com → APIs & Services → Credentials → OAuth client ID (web).
  Redirect URI `<APP_URL>/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`.

In production the keys go into AWS Secrets Manager with `make server-secrets`.

## How it runs

![One small EC2 server runs Caddy, the web app, realtime, the worker and PostgreSQL in Docker Compose. Jenkins on your laptop deploys to it, people sign in with email or GitHub, and it uses S3, SES, Secrets Manager and an IAM role at AWS.](docs/architecture.svg)

| Process               | Port | What it does                                                                 |
| --------------------- | ---- | ---------------------------------------------------------------------------- |
| `@tracklane/web`      | 3000 | Next.js app: pages, server actions, REST API and uploads                     |
| `@tracklane/realtime` | 4001 | Socket.IO: live updates, presence and whiteboard edits                       |
| `@tracklane/worker`   |      | pg-boss jobs: notifications, webhooks, SLAs, automation, snapshots, clean-up |
| Postgres + pgvector   | 5432 | All data, the job queue and change events                                    |
| Mailpit (development) | 8025 | Catches every outgoing email                                                 |

- Services publish change events with `pg_notify` inside their transaction; realtime listens and
  pushes them to the right rooms, so nothing is sent for a change that rolled back.
- Browsers reach realtime through the web origin at `/api/realtime` (Caddy in production, a
  Next.js rewrite in development), so only one port needs to be open.
- Health checks: `GET /api/health` (web, with version, build and database status) and
  `GET :4001/health` (realtime).

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before adding features.

## Releases and deployment

Production runs on an AWS EC2 server (t4g.small, Mumbai) with Docker Compose, created with
Terraform. A local Jenkins on your laptop, using the shared
[jenkins-shared-library](https://github.com/Chaitanya-NK/jenkins-shared-library), builds and
ships it:

- **CI** runs on every push: format, lint, types, unit tests, Terraform and shell checks, a
  secrets scan, a vulnerability audit and the Playwright end-to-end tests. GitHub Actions also
  runs the checks and end-to-end tests, starts the whole Docker stack, and builds the Arm image.
- **Production** is a Jenkins job where you choose `BUMP` (patch, minor or major) and it works
  out the next version from the last tag. It runs every check, builds and scans the Arm image,
  waits for your approval, then publishes, deploys, smoke-tests the live site and creates a
  GitHub Release with notes grouped from the Conventional Commits. A failed deploy or smoke test rolls back
  to the previous version.
- **Every build knows what it is:** version, commit, build number and build time are in the
  image, `/api/health` and the user menu ("Tracklane v0.3.0 · build 4").
- **Backups:** the database and uploads go to S3 every night, with 30 days of versions the
  server can't delete.

Details: [docs/aws.md](docs/aws.md) (server and Terraform) and [docs/jenkins.md](docs/jenkins.md)
(pipelines and releases).

### Self-host it elsewhere

One Linux server with Docker runs everything, with Caddy for HTTPS:

```bash
cp deploy/.env.example deploy/.env  # set DOMAIN, NEXT_PUBLIC_APP_URL, secrets and email
docker compose -f deploy/docker-compose.yml up -d --build
```

[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) lists every environment variable and covers DNS,
updates, backups and other layouts. [docs/DEPLOY-ORACLE.md](docs/DEPLOY-ORACLE.md) walks through
Oracle Cloud's free tier.

## REST API

Create a token under **Settings → API tokens** (read-only or read & write), then:

```bash
curl https://tracklane.chaitanya-nk.com/api/v1/issues?q=assignee%20%3D%20currentUser() \
  -H "Authorization: Bearer tl_…"
```

Search with TQL; create and update issues with status, assignee, labels, components, release and
more; read projects with their statuses, labels, components and releases; add comments. The
reference is at `/developers` and the OpenAPI 3.1 description at `/api/v1/openapi.json`.
Webhooks (**Settings → Webhooks**) are signed with HMAC-SHA256.

## Development

| Command                                 | What it does                                     |
| --------------------------------------- | ------------------------------------------------ |
| `pnpm dev`                              | Start web, realtime and worker in watch mode     |
| `pnpm build`                            | Production build                                 |
| `pnpm lint` / `typecheck` / `test`      | Quality checks                                   |
| `pnpm --filter @tracklane/web test:e2e` | Playwright end-to-end tests (after `pnpm build`) |
| `pnpm format`                           | Format everything with Prettier                  |
| `pnpm db:migrate`                       | Create or apply a migration after schema edits   |
| `pnpm db:studio`                        | Browse the database in Prisma Studio             |

Before committing: `pnpm format && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
Commits follow Conventional Commits with a scope (`feat(web): …`); the release notes are grouped
from them.

```
apps/
  web/        Next.js app: routes, features, shared components, REST API
  realtime/   Socket.IO server
  worker/     Background jobs (pg-boss)
packages/
  core/       Domain constants, types, errors, TQL and pure helpers
  db/         Prisma schema, migrations, seed and the database client
  email/      Email templates and sending
  config/     Shared TypeScript and ESLint configuration
deploy/       Docker Compose for self-hosting, and the production server's files
infra/prod/   Terraform for production on AWS
docs/         Architecture, TQL, security, deployment and operations
```

| Document                                | What's in it                                             |
| --------------------------------------- | -------------------------------------------------------- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layout, layering, conventions and how each feature works |
| [TQL.md](docs/TQL.md)                   | The query language                                       |
| [SECURITY.md](docs/SECURITY.md)         | What the app protects, and what to configure             |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md)     | Self-hosting with Docker Compose                         |
| [aws.md](docs/aws.md)                   | Production on AWS                                        |
| [jenkins.md](docs/jenkins.md)           | CI, Production runs and releases                         |

## Roadmap

| #   | Phase                   | Scope                                                                       |
| --- | ----------------------- | --------------------------------------------------------------------------- |
| 0   | Foundation              | Monorepo, tooling, dev container, CI, app shell, dark mode                  |
| 1   | Auth and workspaces     | Sign-in, onboarding, members, roles                                         |
| 2   | Projects and issues     | Projects, issue detail, comments, activity, labels, attachments             |
| 3   | Board and backlog       | Drag-and-drop board, sprints, swimlanes, quick view, shortcuts              |
| 4   | Views and search        | List view, saved views, TQL search, calendar, timeline, ⌘K                  |
| 5   | Workflow and fields     | Workflow editor, approvals, custom fields, TQL functions                    |
| 6   | Notifications, realtime | Inbox, mentions, email, push, live updates, presence, resolutions           |
| 7   | Reports and time        | Burndown, velocity, cumulative flow, dashboards, workload, timesheets, SLAs |
| 8   | Planning tools          | Releases, goals, automation, dependency graph, recurring issues             |
| 9   | Collaboration           | Docs, diagrams as code, whiteboard, retros, planning poker                  |
| 11  | API and public pages    | REST API v1, webhooks, API docs, request portal, roadmap, status            |
| 12  | Hardening               | Audit log, Google and GitHub sign-in, sessions, security headers, PWA, a11y |

All done. Since then: releases with versions, smoke tests and GitHub Releases (v0.2.0), and
release and components in the issue API (v0.3.0).

### What's not built

- **AI** (phase 10): dropped.
- **SSO (SAML/OIDC):** the "Sign in with SSO" button only explains that it isn't available.
- **More than one web server:** uploads are on the server's disk and rate limits are kept in
  memory, so run one of each process.
- **Project setup through the API:** labels, components, releases and issue links are created
  in the UI.
