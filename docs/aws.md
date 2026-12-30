# Production on AWS (EC2)

One EC2 server runs everything with Docker Compose: Postgres, the web app, realtime, the
worker and Caddy (HTTPS). There is **no RDS**: Postgres runs in a container on the server,
and backups go to S3 every night. The shared [Jenkins](jenkins.md) on your laptop checks, builds and
deploys; GitHub never logs in to the server.

It follows the same pattern as Migration Rehearsal: same AWS account, same Terraform state
bucket, same SES domain, same kind of server.

## What it costs

Mumbai (`ap-south-1`), running all month, at about ₹96 to the dollar, with 18% GST.

| What                                  | A month                    |
| ------------------------------------- | -------------------------- |
| `t4g.small` (Arm, 2 vCPUs, 2 GB)      | ~$8.20 · ₹785              |
| Public IPv4 address                   | ~$3.65 · ₹350              |
| 20 GB gp3 disk                        | ~$1.80 · ₹173              |
| The secret `tracklane/prod`           | $0.40 · ₹38                |
| S3 backups, SES emails, data transfer | a few rupees               |
| **Total with GST**                    | **~$16.50 · about ₹1,600** |

The t4g free trial covers 750 hours a month of **one** `t4g.small` per account, and
Migration Rehearsal already uses it, so this server is billed.

The account's budget alert lives in Migration Rehearsal (`infra/prod`, `monthly_budget`,
$15). **Raise it to about $35** there, or it warns every month once this server runs.

## How it fits together

| Piece                                  | Where                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------- |
| Server, network, role, bucket, secrets | `infra/prod` (Terraform)                                                    |
| What runs on the server                | `deploy/server/compose.prod.yaml`, started by `deploy/server/up.sh`         |
| Settings (no secrets)                  | `deploy/server/prod.env`                                                    |
| Secrets                                | AWS Secrets Manager `tracklane/prod` (server); Jenkins has its own          |
| Commands from your laptop              | `make help` (wraps `scripts/server.sh`)                                     |
| Image                                  | `ghcr.io/chaitanya-nk/tracklane:vX.Y.Z`, built for `linux/arm64` by Jenkins |

- **No keys on the server.** It gets AWS access from its role: read its secret, add and
  read backups (never delete), and send email from `tracklane@chaitanya-nk.com` through
  SES. The role works only from the server's own address.
- **Email** goes through SES with that role (`EMAIL_TRANSPORT=ses`), so there's no SMTP
  password. The domain is already verified in SES for the account.
- **Backups**: `tracklane.dump` (Postgres) and `uploads.tar.gz` (attachments, avatars) in a
  versioned S3 bucket, every night at 02:40 IST and before every deployment. The bucket keeps
  the newest eight and drops older ones after 30 days.

## Set it up (once)

Run everything on your laptop, from the repository, with `.env` loaded
(`set -a; source .env; set +a`). You need the AWS CLI signed in with an administrator
profile (`atrium-infra`, or set `TRACKLANE_AWS_PROFILE`): `make aws-login`. Terraform reads the
usual AWS variables, so point them at the same sign-in in that terminal:

```bash
export AWS_PROFILE="${TRACKLANE_AWS_PROFILE:-atrium-infra}"
[ -n "${TRACKLANE_AWS_CONFIG_FILE:-}" ] && export AWS_CONFIG_FILE="${TRACKLANE_AWS_CONFIG_FILE/#\~/$HOME}"
```

### 1. Your SSH key

```bash
ssh-keygen -t ed25519 -f ~/.ssh/tracklane_server -C tracklane-server
```

Put it in `.env`: `SERVER_KEY=~/.ssh/tracklane_server`

### 2. Jenkins

Tracklane uses the shared Jenkins: [jenkins-shared-library](https://github.com/Chaitanya-NK/jenkins-shared-library).
If it isn't set up yet, follow its README there (`make import FROM=rehearsal/ci` brings over
Migration Rehearsal's Jenkins, or `make secrets` starts fresh). You need its public key in the
next step: `make -s key` in that repository.

### 3. The server

```bash
jenkins_key="$(make -s -C ../jenkins-shared-library key)"   # where you cloned it
printf 'ssh_keys = ["%s", "%s"]\n' "$(cat ~/.ssh/tracklane_server.pub)" "$jenkins_key" > infra/prod/terraform.tfvars
cd infra/prod
terraform init
terraform plan      # read it: a VPC, a server, an address, a role, a bucket, a secret
terraform apply
cd ../..
```

It prints `address`. `terraform.tfvars` stays out of Git.

### 4. DNS

Add an `A` record **`tracklane`** → that address wherever `chaitanya-nk.com`'s DNS is
managed. Your portfolio on the root domain is untouched. Check: `dig +short tracklane.chaitanya-nk.com`.

### 5. Prepare the server

```bash
make server-trust    # records the server's SSH keys in deploy/server/known_hosts — commit it
make server-setup    # Docker, AWS CLI, swap, the nightly backup timer
```

### 6. The secrets of production

```bash
make server-secrets
```

It creates the database password and the auth secret by itself, and asks for the optional
ones (press Enter to skip):

- `GITHUB_CLIENT_ID/SECRET`, `GOOGLE_CLIENT_ID/SECRET` for social sign-in. Callback URLs:
  `https://tracklane.chaitanya-nk.com/api/auth/callback/github` and `…/google`.
- `GHCR_TOKEN`: images on GitHub's registry start out private. Either give a
  [classic token](https://github.com/settings/tokens/new?scopes=read:packages&description=tracklane-server)
  with only `read:packages`, or after the first release make the package public (GitHub →
  your profile → Packages → tracklane → Package settings → Change visibility).
- `VAPID_PRIVATE_KEY` for browser push (its public key goes in `deploy/server/prod.env`).

Run it again any time to change a value; it reaches the server with the next deployment.

### 7. First release

Start Jenkins (`make up` in jenkins-shared-library), open **Tracklane → Production → Build with Parameters**, and
press **Deploy** when it asks. See [jenkins.md](jenkins.md). The first start needs a minute
for the HTTPS certificate.

Then open <https://tracklane.chaitanya-nk.com>, sign up, and create your workspace.

## Every day

```bash
make server-status                       # version, containers, disk, memory, backups
make server-logs
make deploy VERSION=v0.3.0               # any published version, without Jenkins
make server-backup                       # a backup now
make server-restore BACKUP=latest        # or a name from server-status
```

Going back to an older version does not undo database migrations. To undo those too,
restore the backup that `up.sh` made just before the deployment. A restore keeps the
current database under another name, so you can always go back.

## When something is wrong

| What you see                        | What to do                                                                    |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| The site doesn't open               | `make server-status`: all but `migrate` should be "Up"                        |
| An error                            | `make server-logs`                                                            |
| "GitHub does not accept GHCR_TOKEN" | New token, then `make server-secrets`                                         |
| "Could not read the secret"         | `make server-secrets` has not been run, or the role is missing                |
| No emails                           | SES sandbox: the account must have production access to mail anyone           |
| Slow after a busy while             | `t4g` servers save CPU credits when idle and slow down when they run out      |
| Out of memory                       | 2 GB plus 2 GB swap; resize: `instance_type = "t4g.medium"` and apply         |
| The server is gone                  | Steps 3–6 again, deploy the same version, `make server-restore BACKUP=latest` |

## Safety

- Open ports: 22 (keys only), 80 and 443. The database has no port.
- Ubuntu installs security updates by itself; old Docker images are pruned weekly.
- The server's role can't delete backups or change secrets, and only works from its own address.
- Secrets come from AWS at deploy time; Docker keeps them in the container settings, which
  only an administrator of the server can read.
