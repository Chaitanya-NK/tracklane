#!/usr/bin/env bash
# Everything we do with the production server, from your own machine:
#   server.sh trust            write down who the server is (after terraform apply)
#   server.sh setup            prepare a new server
#   server.sh secrets          type in the secrets of production
#   server.sh deploy v0.1.0    start a version, also an older one
#   server.sh back v0.1.0      leave this version, and start the one before
#   server.sh status           what runs, the disk, and the newest backups
#   server.sh logs             the last lines of the logs
#   server.sh backup           save a backup now
#   server.sh restore NAME     go back to a backup ("latest", or a name from status)
# SERVER_KEY is the file with your SSH key. SERVER overrides ubuntu@<site>.
set -euo pipefail
cd "$(dirname "$0")/.."
site="$(sed -n 's/^SITE_ADDRESS=//p' deploy/server/prod.env)"
server="${SERVER:-ubuntu@$site}"
folder=/opt/tracklane
options=(-o StrictHostKeyChecking=yes -o "UserKnownHostsFile=deploy/server/known_hosts")
if [ -n "${SERVER_KEY:-}" ]; then
  options+=(-i "${SERVER_KEY/#\~/$HOME}" -o IdentitiesOnly=yes)
fi
if [ -t 0 ]; then # a person types the passphrase once in five minutes
  options+=(-o ControlMaster=auto -o ControlPersist=5m -o "ControlPath=$HOME/.ssh/tracklane-%C")
else
  options+=(-o BatchMode=yes)
fi
# shellcheck disable=SC2029 # our own values may go into the command
remote() { ssh "${options[@]}" "$server" "$@"; }

copy_files() {
  (cd deploy/server && tar -c ./*.sh prod.env compose.prod.yaml -C .. Caddyfile) \
    | remote "tar -C $folder -x --unlink-first --no-same-owner"
}

# secret asks for one value. Nothing shows while typing, and Enter keeps the old one.
secret() {
  local value
  read -rsp "$1 ($2): " value
  echo
  if [ -n "$value" ]; then
    export "$1=$value"
    names+=("$1")
  fi
}

enter_secrets() {
  local names=() have
  have="$(scripts/secrets.sh list tracklane/prod)"
  echo "Enter keeps a value that is there already. Stored now: $(tr '\n' ' ' <<<"${have:-nothing}")"
  secret GITHUB_CLIENT_ID "GitHub OAuth app for production, optional"
  secret GITHUB_CLIENT_SECRET "of the same app"
  secret GOOGLE_CLIENT_ID "Google OAuth client, optional"
  secret GOOGLE_CLIENT_SECRET "of the same client"
  secret VAPID_PRIVATE_KEY "web push, optional; the public key goes in prod.env"
  secret GHCR_TOKEN "GitHub token with read:packages, only while the image is private"
  if ! grep -qx POSTGRES_PASSWORD <<<"$have"; then # the database keeps its first one
    POSTGRES_PASSWORD="$(openssl rand -hex 24)"
    export POSTGRES_PASSWORD
    names+=(POSTGRES_PASSWORD)
  fi
  if ! grep -qx BETTER_AUTH_SECRET <<<"$have"; then # changing it signs everyone out
    BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
    export BETTER_AUTH_SECRET
    names+=(BETTER_AUTH_SECRET)
  fi
  if [ "${#names[@]}" -gt 0 ]; then
    scripts/secrets.sh push tracklane/prod "${names[@]}"
  fi
}

# trust writes down who our server is, so SSH notices an impostor. The keys come from AWS,
# where the server printed them when it started for the first time.
trust() {
  local region profile id address keys
  region="$(sed -n 's/^AWS_REGION=//p' deploy/server/prod.env)"
  profile="${TRACKLANE_AWS_PROFILE:-atrium-infra}"
  [ -z "${TRACKLANE_AWS_CONFIG_FILE:-}" ] || export AWS_CONFIG_FILE="${TRACKLANE_AWS_CONFIG_FILE/#\~/$HOME}"
  local aws=(aws --profile "$profile" --region "$region")
  read -r id address < <("${aws[@]}" ec2 describe-instances --output text \
    --filters "Name=tag:Name,Values=tracklane-prod" "Name=instance-state-name,Values=running" \
    --query 'Reservations[].Instances[].[InstanceId,PublicIpAddress]')
  echo "Asking AWS for the keys of $id. A new server needs a few minutes to print them."
  for _ in $(seq 40); do
    keys="$("${aws[@]}" ec2 get-console-output --instance-id "$id" --latest --query Output --output text \
      | sed -n '/BEGIN SSH HOST KEY KEYS/,/END SSH HOST KEY KEYS/p' \
      | grep -oE '(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+' || true)"
    if [ -n "$keys" ]; then
      while read -r key; do echo "$site,$address $key"; done <<<"$keys" >deploy/server/known_hosts
      echo "Saved in deploy/server/known_hosts. Commit it: Jenkins needs it too."
      return
    fi
    sleep 15
  done
  echo "The server has printed no keys. Is it still starting?" >&2
  return 1
}

case "${1:-}" in
  setup)
    remote "cat > /tmp/setup.sh && sudo bash /tmp/setup.sh \"\$USER\"; result=\$?; rm /tmp/setup.sh; exit \$result" <deploy/server/setup.sh
    ;;
  secrets) enter_secrets ;;
  trust) trust ;;
  deploy)
    version="${2:?name a version, such as v0.1.0}"
    if [[ ! "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      echo "A version looks like v0.1.0, not like $version." >&2
      exit 1
    fi
    copy_files
    remote "$folder/up.sh $version"
    ;;
  back)
    bad="${2:?name the version that does not work}"
    remote "cd $folder && if [ \"\$(cat version 2>/dev/null)\" = '$bad' ]; then good=previous; else good=version; fi
      if [ ! -e \$good ]; then echo 'There is no version before this one.' >&2; exit 1; fi
      ./up.sh \"\$(cat \$good)\""
    ;;
  status)
    remote "cd $folder && echo \"Version: \$(cat version 2>/dev/null || echo none)\"
      docker ps --all --filter name=^tracklane- --format 'table {{.Names}}\t{{.Status}}'
      df -h / | tail -1 | awk '{print \"Disk: \" \$5 \" used\"}'; free -m | awk '/Mem:/ {print \"Memory: \" \$3 \" of \" \$2 \" MB used\"}'
      echo 'Backups (newest first):'; ./backups.sh | head -5"
    ;;
  logs)
    remote "for s in web realtime worker caddy; do echo \"── \$s\"; docker logs --tail 30 tracklane-\$s-1 2>&1; done
      systemctl status --no-pager --lines 5 tracklane-backup.service || true"
    ;;
  backup) remote "$folder/backup.sh" ;;
  restore)
    name="${2:?name a backup, or latest}"
    if [[ ! "$name" =~ ^(latest|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z)$ ]]; then
      echo "Take the name from: make server-status" >&2
      exit 1
    fi
    remote "cd $folder && ./restore.sh $name && ./up.sh \"\$(cat version)\""
    ;;
  *) sed -n '2,13s/^# \{0,1\}//p' "$0" && exit 1 ;;
esac
