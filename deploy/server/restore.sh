#!/usr/bin/env bash
# Puts a backup in the place of the database: restore.sh latest, or a name from backups.sh
# such as 2027-01-05T21:14:02Z. The database you have now stays, under another name, so you
# can always go back. Uploaded files from the same night are added back as well.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=deploy/server/lib.sh
source ./lib.sh

name="${1:-latest}"
pick() { # the S3 version id of an object for the chosen backup
  local key="$1" query
  if [ "$name" = latest ]; then
    query="Versions[?Key==\`$key\` && IsLatest].VersionId | [0]"
  else
    # The upload of the files ends a little after the one of the database.
    query="sort_by(Versions[?Key==\`$key\` && LastModified >= \`${name%Z}\`], &LastModified)[0].VersionId"
  fi
  aws s3api list-object-versions --bucket "$BACKUP_BUCKET" --prefix "$key" --query "$query" --output text
}
dump_version="$(pick tracklane.dump)"
if [ -z "$dump_version" ] || [ "$dump_version" = None ]; then
  echo "There is no backup called $name. See: make server-backups" >&2
  exit 1
fi

container=tracklane-postgres-1
new="restore_$$"
old="before_restore_$(date -u +%Y%m%d_%H%M%S)"
pg() { docker exec "$container" "$@"; }
sql() { pg psql -U tracklane -d "$1" -v ON_ERROR_STOP=1 -Atqc "$2"; }

work="$(mktemp -d)"
trap 'rm -rf "$work"; pg dropdb -U tracklane --if-exists "$new" >/dev/null 2>&1 || true' EXIT
fetch() { aws s3api get-object --bucket "$BACKUP_BUCKET" --key "$1" --version-id "$2" "$work/$1" >/dev/null; }
fetch tracklane.dump "$dump_version"

"${compose[@]}" stop web realtime worker >/dev/null

pg createdb -U tracklane "$new"
pg psql -U tracklane -d "$new" -qc "CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS citext;" >/dev/null
docker exec -i "$container" pg_restore -U tracklane --no-owner --exit-on-error -d "$new" <"$work/tracklane.dump"

# Both names change together, or neither does.
sql postgres "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'tracklane'" >/dev/null
sql postgres "BEGIN; ALTER DATABASE tracklane RENAME TO $old; ALTER DATABASE $new RENAME TO tracklane; COMMIT"

files_version="$(pick uploads.tar.gz)"
if [ -n "$files_version" ] && [ "$files_version" != None ]; then
  fetch uploads.tar.gz "$files_version"
  docker run --rm -i -v tracklane_uploads:/data --entrypoint tar "$IMAGE:$(cat version)" -xzf - -C /data <"$work/uploads.tar.gz"
fi

echo "The database is back at backup $name. The one from before is now called $old."
echo "When you no longer need it: docker exec $container dropdb -U tracklane $old"
