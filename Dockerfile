# syntax=docker/dockerfile:1.7
# One image for every Tracklane process; Compose picks the command:
#   web       apps/web       next start
#   realtime  apps/realtime  tsx src/index.ts
#   worker    apps/worker    tsx src/index.ts
#   migrate   packages/db    prisma migrate deploy
#
# It builds for another processor without emulating the slow part: Next.js compiles on the
# machine that builds (BUILDPLATFORM), and only the dependency install runs for the target
# (e.g. linux/arm64 for a Graviton server), because some packages ship native code.
#
# NEXT_PUBLIC_* values are compiled into the browser bundle, so they are build arguments:
# rebuild the image after changing them.

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && corepack enable
WORKDIR /app

# ── Compile the web app on the build machine ────────────────────────────────────────────
FROM --platform=$BUILDPLATFORM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    CI=true pnpm install --frozen-lockfile

ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_APP_LOCALE=en-IN
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY=
# Server-only values aren't needed to build; real ones come from the environment at runtime.
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_APP_LOCALE=$NEXT_PUBLIC_APP_LOCALE \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    REALTIME_INTERNAL_URL=http://realtime:4001 \
    SKIP_ENV_VALIDATION=1 \
    NODE_ENV=production

# Next.js keeps its compile cache in .next/cache. A cache mount carries it from one image
# build to the next, so a release that changed little compiles in a fraction of the time.
RUN --mount=type=cache,id=next-cache,target=/app/apps/web/.next/cache \
    pnpm --filter @tracklane/db exec prisma generate \
 && cd apps/web && node_modules/.bin/next build

# ── Dependencies for the target processor ───────────────────────────────────────────────
FROM base AS runtime
COPY . .
# Dependencies stay owned by root: the app only reads them. The package managers aren't
# needed to run, and npm's bundled packages carry their own advisories, so they go.
RUN --mount=type=cache,id=pnpm-store-target,target=/pnpm/store \
    CI=true pnpm install --frozen-lockfile \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
      /usr/local/bin/pnpm /usr/local/bin/pnpx /root/.cache \
 && find /pnpm -mindepth 1 -maxdepth 1 ! -name store -exec rm -rf {} +
# The generated Prisma client is plain TypeScript/WASM and the .next output is JavaScript,
# so both carry over from the build machine.
COPY --from=build --chown=node:node /app/packages/db/src/generated /app/packages/db/src/generated
COPY --from=build --chown=node:node /app/apps/web/.next /app/apps/web/.next

# Which build this is (Jenkins passes them; see scripts/ci.sh image). The app reports them at
# /api/health and in the user menu. Last, so a new build number reuses every layer above.
ARG VERSION=dev
ARG COMMIT=
ARG BUILT_AT=
ARG RELEASE_BUILD=
ENV NODE_ENV=production \
    APP_VERSION=$VERSION \
    APP_COMMIT=$COMMIT \
    APP_BUILD=$RELEASE_BUILD \
    APP_BUILT_AT=$BUILT_AT
LABEL org.opencontainers.image.title="Tracklane" \
      org.opencontainers.image.source="https://github.com/Chaitanya-NK/tracklane" \
      org.opencontainers.image.url="https://tracklane.chaitanya-nk.com" \
      org.opencontainers.image.version=$VERSION \
      org.opencontainers.image.revision=$COMMIT \
      org.opencontainers.image.created=$BUILT_AT
# Attachment and avatar storage (mount a volume here).
RUN mkdir -p /app/.data/uploads && chown -R node:node /app/.data
USER node
WORKDIR /app/apps/web
EXPOSE 3000 4001
CMD ["node_modules/.bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
