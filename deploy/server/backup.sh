#!/usr/bin/env bash
# Saves the database and the uploaded files in S3. A timer runs it every night, and up.sh
# before every new version. Each run adds a new version of the same two objects; the
# bucket keeps the newest eight and drops older ones after 30 days.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=deploy/server/lib.sh
source ./lib.sh

docker exec tracklane-postgres-1 pg_dump -U tracklane --format=custom --no-owner tracklane \
  | aws s3 cp --quiet - "s3://$BACKUP_BUCKET/tracklane.dump"
docker exec tracklane-web-1 tar -C /app/.data/uploads -czf - . \
  | aws s3 cp --quiet - "s3://$BACKUP_BUCKET/uploads.tar.gz"
echo "Backed up to s3://$BACKUP_BUCKET at $(date -u +%FT%TZ)."
