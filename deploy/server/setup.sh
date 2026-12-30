#!/usr/bin/env bash
# Prepares a new Ubuntu server. Safe to run again. "make server-setup" copies it there and
# runs it as root.
set -euo pipefail
user="${1:?name the user who deploys}"

cloud-init status --wait >/dev/null || true # a new server is still busy with itself

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -qy docker.io docker-compose-v2 curl jq unzip unattended-upgrades
systemctl enable --now docker
usermod -aG docker "$user"

# AWS CLI v2 (Ubuntu 24.04 has no package): reads the secrets and stores backups with the
# server's role.
if ! command -v aws >/dev/null; then
  work="$(mktemp -d)"
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o "$work/aws.zip"
  unzip -q "$work/aws.zip" -d "$work"
  "$work/aws/install" --update >/dev/null
  rm -rf "$work"
fi

install -d -o "$user" -g "$user" -m 755 /opt/tracklane

# A small server needs some room for a moment when everything starts at once.
if [ ! -e /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
  swapon -a
fi
echo "vm.swappiness=10" > /etc/sysctl.d/90-tracklane.conf
sysctl --quiet --load /etc/sysctl.d/90-tracklane.conf

# Old images pile up with every version; keep the disk tidy.
cat > /etc/cron.weekly/tracklane-docker-prune <<'CRON'
#!/bin/sh
docker image prune --all --force --filter "until=336h" >/dev/null
CRON
chmod +x /etc/cron.weekly/tracklane-docker-prune

cat > /etc/systemd/system/tracklane-backup.service <<UNIT
[Unit]
Description=Back up the Tracklane database and uploads to S3
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=$user
ExecStart=/opt/tracklane/backup.sh
UNIT
cat > /etc/systemd/system/tracklane-backup.timer <<'UNIT'
[Unit]
Description=Back up Tracklane every night

[Timer]
# 02:40 in India.
OnCalendar=*-*-* 21:10:00 UTC
RandomizedDelaySec=10m
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now tracklane-backup.timer
echo "The server is ready."
