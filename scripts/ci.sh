#!/usr/bin/env bash
# Every check that a commit must pass. Jenkins runs them one by one, and so can you:
#   ci.sh prepare              get the dependencies
#   ci.sh web                  format, lint, types, unit tests
#   ci.sh e2e                  migrations, seed, build and Playwright, against a real database
#   ci.sh files                shell scripts and Terraform
#   ci.sh secrets              is there a secret anywhere in the Git history?
#   ci.sh vulnerabilities      known problems in production dependencies
#   ci.sh image VERSION        build the image for the server (linux/arm64)
#   ci.sh scan VERSION         known problems in the image
#   ci.sh push VERSION         upload the image
#   ci.sh next patch           print the next version: patch, minor or major
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p reports
image="$(sed -n 's/^IMAGE=//p' deploy/server/prod.env)"
export NEXT_TELEMETRY_DISABLED=1 CI=true

version() {
  if [[ ! "${1:-}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.]+)?$ ]]; then
    echo "A version looks like v0.1.0, not like \"${1:-}\"." >&2
    return 1
  fi
}

# A throwaway .env for checks: the database below, and a random auth secret.
ci_env() {
  cp .env.example .env
  sed -i "s#^BETTER_AUTH_SECRET=.*#BETTER_AUTH_SECRET=$(openssl rand -base64 32)#" .env
  sed -i "s#^DATABASE_URL=.*#DATABASE_URL=$1#" .env
}

e2e() {
  local container=tracklane-ci-postgres host="${CI_DOCKER_HOST:-localhost}" port="${CI_DB_PORT:-55498}"
  local url="postgresql://tracklane:tracklane@$host:$port/tracklane"
  # shellcheck disable=SC2064 # the name is known now
  trap "docker rm --force --volumes $container >/dev/null 2>&1 || true" EXIT
  docker rm --force --volumes "$container" >/dev/null 2>&1 || true
  docker run --detach --name "$container" --publish "$port:5432" \
    --env POSTGRES_USER=tracklane --env POSTGRES_PASSWORD=tracklane --env POSTGRES_DB=tracklane \
    pgvector/pgvector:pg17 >/dev/null
  # While it sets itself up, it answers on its socket but not on its port.
  for _ in $(seq 60); do
    docker exec "$container" pg_isready --quiet --host 127.0.0.1 --username tracklane && break
    sleep 1
  done
  ci_env "$url"
  export DATABASE_URL="$url"
  pnpm --filter @tracklane/db migrate:deploy
  # Exit code 2 means schema.prisma has changes that no migration covers.
  pnpm --filter @tracklane/db exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
  pnpm db:seed
  pnpm build
  PLAYWRIGHT_JUNIT_OUTPUT_NAME="$PWD/reports/e2e.xml" pnpm --filter @tracklane/web exec playwright test --reporter=line,junit
}

image() {
  local site
  site="$(sed -n 's/^SITE_ADDRESS=//p' deploy/server/prod.env)"
  # NEXT_PUBLIC_* values from prod.env are compiled in.
  local args=(--build-arg "VERSION=$1" --build-arg "NEXT_PUBLIC_APP_URL=https://$site")
  for name in NEXT_PUBLIC_APP_LOCALE NEXT_PUBLIC_VAPID_PUBLIC_KEY; do
    args+=(--build-arg "$name=$(sed -n "s/^$name=//p" deploy/server/prod.env)")
  done
  docker build --platform linux/arm64 "${args[@]}" --tag "$image:$1" .
}

case "${1:-}" in
  prepare)
    docker version --format 'Docker {{.Server.Version}}' # better now than after 20 minutes
    pnpm install --frozen-lockfile
    pnpm db:generate
    ;;
  web)
    ci_env postgresql://unused:unused@localhost:1/unused
    pnpm format:check
    pnpm lint
    pnpm typecheck
    pnpm test
    ;;
  e2e) e2e ;;
  files)
    git ls-files -z '*.sh' | xargs -0 shellcheck -x
    terraform -chdir=infra/prod fmt -check -diff
    terraform -chdir=infra/prod init -backend=false -input=false -lockfile=readonly >/dev/null
    terraform -chdir=infra/prod validate
    ;;
  secrets) gitleaks git --redact --verbose . ;;
  vulnerabilities) pnpm audit --prod --audit-level high ;;
  image)
    version "${2:-}"
    image "$2"
    ;;
  scan)
    version "${2:-}"
    # Show everything serious; fail only if something critical has a fix.
    trivy image --quiet --ignore-unfixed --severity HIGH,CRITICAL "$image:$2"
    trivy image --quiet --ignore-unfixed --severity CRITICAL --exit-code 1 --format json --output /dev/null "$image:$2"
    trivy image --quiet --format cyclonedx --output reports/tracklane.sbom.json "$image:$2"
    ;;
  push)
    version "${2:-}"
    docker push --quiet "$image:$2"
    docker image rm "$image:$2" >/dev/null
    ;;
  next)
    last="$(git tag --list 'v*' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort --version-sort | tail -1 || true)"
    IFS=. read -r major minor patch <<<"${last#v}"
    case "$last:${2:-}" in
      :patch | :minor | :major) echo v0.1.0 ;;
      *:patch) echo "v$major.$minor.$((patch + 1))" ;;
      *:minor) echo "v$major.$((minor + 1)).0" ;;
      *:major) echo "v$((major + 1)).0.0" ;;
      *) echo "Say patch, minor or major." >&2 && exit 1 ;;
    esac
    ;;
  *) sed -n '2,12s/^# \{0,1\}//p' "$0" && exit 1 ;;
esac
