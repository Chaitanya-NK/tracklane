#!/usr/bin/env bash
# Looks at the live site from outside, as a visitor does: smoke.sh tracklane.example.com v0.1.0
# With COMMIT and RELEASE_BUILD set (Jenkins sets them), it also checks that the site runs
# exactly that build. Each check is one line, and one test in reports/smoke.xml (JUnit).
# shellcheck disable=SC2329 # "check" calls the functions
set -euo pipefail
cd "$(dirname "$0")/.."
site="${1:?name the site}"
version="${2:?name the version}"
failed=0
cases=()

mkdir -p reports
xml() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g' <<<"$1"; }
report() {
  local failures=0 case
  for case in "${cases[@]}"; do [[ "$case" != *"<failure"* ]] || failures=$((failures + 1)); done
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo "<testsuite name=\"Smoke test of $(xml "$site")\" tests=\"${#cases[@]}\" failures=\"$failures\">"
    printf '%s\n' "${cases[@]}"
    echo '</testsuite>'
  } >reports/smoke.xml
}
trap report EXIT

check() { # what we want, then a command that must work
  local what="$1" start seconds output
  shift
  start="$(date +%s.%N)"
  if output="$("$@" 2>&1)"; then
    echo "ok      $what"
    seconds="$(awk "BEGIN { printf \"%.2f\", $(date +%s.%N) - $start }")"
    cases+=("  <testcase classname=\"smoke\" name=\"$(xml "$what")\" time=\"$seconds\"/>")
  else
    echo "FAILED  $what"
    failed=1
    seconds="$(awk "BEGIN { printf \"%.2f\", $(date +%s.%N) - $start }")"
    cases+=("  <testcase classname=\"smoke\" name=\"$(xml "$what")\" time=\"$seconds\"><failure message=\"$(xml "${output:-nothing matched}" | head -c 500)\"/></testcase>")
  fi
}
get() { curl --silent --show-error --max-time 15 --retry 3 --retry-connrefused "$@"; }
status() { [ "$(get --output /dev/null --write-out '%{http_code}' "$2")" = "$1" ]; }
contains() { get "$2" | grep --fixed-strings "$1"; }
redirects() { get --output /dev/null --write-out '%{redirect_url}' "http://$site/" | grep "^https://"; }
header() { get --head "https://$site/sign-in" | grep --ignore-case "^$1:"; }
fast() { # the URL answers within this many seconds
  awk -v t="$(get --output /dev/null --write-out '%{time_total}' "$2")" -v max="$1" 'BEGIN { exit !(t < max) }'
}
certificate() { # valid for at least this many more days
  local pem # read it whole first: x509 stops reading early, which would kill s_client
  pem="$(openssl s_client -connect "$site:443" -servername "$site" </dev/null 2>/dev/null)" || true
  openssl x509 -noout -checkend $(($1 * 86400)) <<<"$pem"
}

health="https://$site/api/health"
check "the site runs $version" contains "\"version\":\"$version\"" "$health"
if [ -n "${COMMIT:-}" ]; then
  check "it is commit ${COMMIT:0:7}" contains "\"commit\":\"$COMMIT\"" "$health"
fi
if [ -n "${RELEASE_BUILD:-}" ]; then
  check "it is build $RELEASE_BUILD" contains "\"build\":\"$RELEASE_BUILD\"" "$health"
fi
check "the database answers" contains '"database":{"ok":true' "$health"
check "the health check answers within 2 seconds" fast 2 "$health"
check "the sign-in page opens" status 200 "https://$site/sign-in"
check "the sign-in page opens within 3 seconds" fast 3 "https://$site/sign-in"
check "signed-out visitors go to sign-in" status 307 "https://$site/acme/projects"
check "the REST API wants a token" status 401 "https://$site/api/v1/me"
check "live updates answer" contains '"sid"' "https://$site/api/realtime/?EIO=4&transport=polling"
check "the app can be installed" status 200 "https://$site/manifest.webmanifest"
check "HTTP leads to HTTPS" redirects
check "the certificate is good for 14 more days" certificate 14
check "browsers must use HTTPS" header Strict-Transport-Security
check "other sites cannot frame ours" header Content-Security-Policy
check "browsers don't guess file types" header X-Content-Type-Options
exit "$failed"
