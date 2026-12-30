#!/usr/bin/env bash
# Lists the database backups, newest first: the name to restore, and its size.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=deploy/server/lib.sh
source ./lib.sh
# shellcheck disable=SC2016 # backquotes are JMESPath literals
aws s3api list-object-versions --bucket "$BACKUP_BUCKET" --prefix tracklane.dump \
  --query 'Versions[?Key==`tracklane.dump`].[LastModified,Size]' --output text \
  | sort -r | awk '{ printf "%s  %6.1f MB\n", substr($1, 1, 19) "Z", $2 / 1048576 }'
