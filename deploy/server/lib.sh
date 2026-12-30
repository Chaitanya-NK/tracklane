#!/usr/bin/env bash
# Shared by the scripts on the server. Loads prod.env, and with "secrets" also the secrets
# from AWS Secrets Manager, read with the server's role.
# shellcheck disable=SC2034 # the callers use these
set -a
# shellcheck source=deploy/server/prod.env
source "$(dirname "${BASH_SOURCE[0]}")/prod.env"
set +a

load_secrets() {
  local json
  json="$(aws secretsmanager get-secret-value --secret-id "$SECRET_ID" --query SecretString --output text)" || {
    echo "Could not read the secret $SECRET_ID. Has it been filled in (make server-secrets)?" >&2
    return 1
  }
  while IFS= read -r -d '' pair; do
    export "${pair?}"
  done < <(jq -j 'to_entries[] | "\(.key)=\(.value)\u0000"' <<<"$json")
}

compose=(docker compose -f "$(dirname "${BASH_SOURCE[0]}")/compose.prod.yaml")
