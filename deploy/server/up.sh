#!/usr/bin/env bash
# Starts a version on the server: up.sh v0.1.0. "make deploy" and Jenkins run it there.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=deploy/server/lib.sh
source ./lib.sh
load_secrets

export VERSION="${1:?name a version, such as v0.1.0}"

if [ -n "${GHCR_TOKEN:-}" ]; then # the images are private
  DOCKER_CONFIG="$(mktemp -d)" # the token goes away with this folder
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  docker login ghcr.io --username token --password-stdin <<<"$GHCR_TOKEN" >/dev/null 2>&1 || {
    echo "GitHub does not accept GHCR_TOKEN. It may have expired." >&2
    exit 1
  }
fi
"${compose[@]}" pull --quiet

if [ -n "$(docker ps --quiet --filter name=^tracklane-postgres-1$)" ]; then
  ./backup.sh
fi
if ! "${compose[@]}" up --detach --remove-orphans; then
  "${compose[@]}" logs --tail 20 migrate >&2
  exit 1
fi

echo "Waiting for https://$SITE_ADDRESS. The first time, it needs a minute for its certificate."
for _ in $(seq 80); do
  answer="$(curl --silent --max-time 5 --resolve "$SITE_ADDRESS:443:127.0.0.1" "https://$SITE_ADDRESS/api/health" || true)"
  if grep -q "\"version\":\"$VERSION\"" <<<"$answer"; then
    if [ -e version ] && [ "$(cat version)" != "$VERSION" ]; then
      mv version previous # for "server.sh back"
    fi
    echo "$VERSION" > version
    echo "$VERSION is live."
    exit 0
  fi
  sleep 3
done
echo "$VERSION does not answer. The version before was $(cat version 2>/dev/null || echo none). The last lines of the logs:" >&2
"${compose[@]}" logs --tail 20 migrate web realtime worker >&2
exit 1
