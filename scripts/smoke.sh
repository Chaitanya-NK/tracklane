#!/usr/bin/env bash
# Looks at the live site from outside, as a visitor does: smoke.sh tracklane.example.com v0.1.0
# shellcheck disable=SC2329 # "check" calls the functions
set -euo pipefail
site="${1:?name the site}"
version="${2:?name the version}"
failed=0

check() { # what we want, then a command that must work
  local what="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "ok      $what"
  else
    echo "FAILED  $what"
    failed=1
  fi
}
get() { curl --silent --show-error --max-time 15 --retry 3 --retry-connrefused "$@"; }
status() { [ "$(get --output /dev/null --write-out '%{http_code}' "$2")" = "$1" ]; }
contains() { get "$2" | grep --fixed-strings "$1"; }
redirects() { get --output /dev/null --write-out '%{redirect_url}' "http://$site/" | grep "^https://"; }
header() { get --head "https://$site/sign-in" | grep --ignore-case "^$1:"; }

check "the site runs $version" contains "\"version\":\"$version\"" "https://$site/api/health"
check "the database answers" contains '"database":{"ok":true' "https://$site/api/health"
check "the sign-in page opens" status 200 "https://$site/sign-in"
check "signed-out visitors go to sign-in" status 307 "https://$site/acme/projects"
check "the REST API wants a token" status 401 "https://$site/api/v1/me"
check "live updates answer" contains '"sid"' "https://$site/api/realtime/?EIO=4&transport=polling"
check "HTTP leads to HTTPS" redirects
check "browsers must use HTTPS" header Strict-Transport-Security
check "other sites cannot frame ours" header Content-Security-Policy
exit "$failed"
