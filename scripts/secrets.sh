#!/usr/bin/env bash
# Reads and writes the secrets in AWS Secrets Manager. Each secret is one JSON object of
# environment variables:
#   secrets.sh list SECRET             the names, never the values
#   secrets.sh push SECRET NAME...     store these variables from your shell
#   secrets.sh remove SECRET NAME...   delete them
#   secrets.sh run SECRET -- COMMAND   run a command with the values in its environment
# SECRET is tracklane/prod. It uses its own variables, not AWS_PROFILE,
# because those may belong to your employer's account:
#   TRACKLANE_AWS_PROFILE      default atrium-infra
#   TRACKLANE_AWS_CONFIG_FILE  optional, another AWS config file
set -euo pipefail
account="$(sed -n 's/^AWS_ACCOUNT=//p' "$(dirname "$0")/../deploy/server/prod.env")"
region="$(sed -n 's/^AWS_REGION=//p' "$(dirname "$0")/../deploy/server/prod.env")"
if [ -n "${TRACKLANE_AWS_CONFIG_FILE:-}" ]; then
  export AWS_CONFIG_FILE="${TRACKLANE_AWS_CONFIG_FILE/#\~/$HOME}"
fi
aws=(aws --profile "${TRACKLANE_AWS_PROFILE:-atrium-infra}" --region "$region")

check_account() {
  local actual
  actual="$("${aws[@]}" sts get-caller-identity --query Account --output text 2>/dev/null)" || {
    echo "AWS does not know you. Sign in: aws sso login --profile ${TRACKLANE_AWS_PROFILE:-atrium-infra}" >&2
    return 1
  }
  if [ "$actual" != "$account" ]; then
    echo "This is AWS account $actual, not $account. Nothing was read or changed." >&2
    return 1
  fi
}

current() { # the JSON object, or {} when nothing is stored yet
  "${aws[@]}" secretsmanager get-secret-value --secret-id "$1" --query SecretString --output text 2>/dev/null || echo '{}'
}

store() { # secret, JSON (written through a private file, never on the command line)
  local file
  file="$(umask 077 && mktemp)"
  printf '%s' "$2" >"$file"
  "${aws[@]}" secretsmanager put-secret-value --secret-id "$1" --secret-string "file://$file" >/dev/null
  rm -f "$file"
}

command="${1:-}"
secret="${2:-}"
case "$command" in
  list | push | remove | run)
    [ "$secret" = tracklane/prod ] || { echo "Name tracklane/prod. (Jenkins' secrets are in jenkins-shared-library.)" >&2 && exit 1; }
    check_account
    ;;
  *) sed -n '2,11s/^# \{0,1\}//p' "$0" && exit 1 ;;
esac
shift 2

case "$command" in
  list) current "$secret" | jq -r 'keys[]' ;;
  push)
    json="$(current "$secret")"
    for name in "$@"; do
      [ -n "${!name:-}" ] || { echo "$name has no value in this shell." >&2 && exit 1; }
      json="$(jq --arg k "$name" --arg v "${!name}" '.[$k] = $v' <<<"$json")"
    done
    store "$secret" "$json"
    echo "Saved: $*"
    ;;
  remove)
    json="$(current "$secret")"
    for name in "$@"; do json="$(jq --arg k "$name" 'del(.[$k])' <<<"$json")"; done
    store "$secret" "$json"
    echo "Removed: $*"
    ;;
  run)
    [ "${1:-}" = -- ] && shift
    while IFS= read -r -d '' pair; do
      name="${pair%%=*}"
      if [ -n "${!name:-}" ]; then
        echo "$name is set in your shell, so that value wins." >&2
      else
        export "${pair?}"
      fi
    done < <(current "$secret" | jq -j 'to_entries[] | "\(.key)=\(.value)\u0000"')
    exec "$@"
    ;;
esac
