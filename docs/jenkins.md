# Jenkins

Jenkins runs on your own machine, in containers, like Migration Rehearsal's. Two pipelines:

| Pipeline       | When                         | What                                                                                                 |
| -------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| **CI**         | Every commit on every branch | All checks; GitHub shows the result next to the commit. On `main` it also builds the image.          |
| **Production** | When you start it            | All checks on `main`, the Arm image, a scan, **your approval**, the deployment and a live smoke test |

If the new version fails its smoke test, **Production** puts the previous version back.

GitHub Actions keeps running too, until Jenkins has proven itself.

## What a commit must pass

1. Format, lint, types and unit tests
2. Shell scripts (ShellCheck) and Terraform (`fmt`, `validate`)
3. No secret anywhere in the Git history (gitleaks)
4. No known high or critical vulnerability in production dependencies (`pnpm audit`)
5. End-to-end: migrations apply, the schema matches them, the seed loads, the app builds,
   and the Playwright suite passes against a real Postgres
6. (main and Production) The `linux/arm64` image builds and has no critical vulnerability
   with a fix (Trivy)

Each is a command of `scripts/ci.sh`, so you can run it without Jenkins: `scripts/ci.sh web`.

## Every day

```bash
make jenkins         # start it, or apply new settings
make jenkins-stop    # stop it, and keep its data
```

It's at <http://jenkins.localhost:18082>, user `admin`. Both pipelines are in the folder
**Tracklane**. Blue Ocean: <http://jenkins.localhost:18082/blue>. Jenkins asks GitHub for new
commits every minute, because GitHub can't call your machine.

**To deploy:** **Production → Build with Parameters**, choose patch/minor/major. When the
checks pass, it waits up to a day for you to press **Deploy**. To put an older version back,
start it with that version in `EXISTING`.

**While your machine is off, nothing is checked or deployed.**

## Next to Migration Rehearsal's Jenkins

They are separate (`tracklane-jenkins` on port 18082, `rehearsal-jenkins` on 18081), each
with its own data, agent and Docker engine. Each needs about **4 GB of memory while it
builds**. If your laptop is short on memory, stop one while the other works
(`make jenkins-stop` in that repository).

## Set it up

1. **The secret**: `infra/prod` makes `tracklane/ci` (step 2 of [aws.md](aws.md)).
2. **A GitHub token**: a [classic token](https://github.com/settings/tokens/new?scopes=repo,write:packages&description=tracklane-jenkins)
   with `repo` and `write:packages` (the registry doesn't accept fine-grained tokens).
3. **Type in the secrets and start it:**

   ```bash
   make jenkins-secrets
   make jenkins
   ```

   The first start downloads several GB (Node, Chromium, Trivy…) and takes a while.

## Good to know

- All settings are in `deploy/jenkins`. Jenkins forgets what you change in the browser.
- The server is Arm (Graviton). On an Apple Silicon or other Arm laptop the image builds
  natively. On an Intel/AMD laptop, Next.js still compiles natively and only the dependency
  install runs emulated for Arm (the `binfmt` service sets that up), so a build takes a few
  minutes longer.
- Builds have a Docker engine of their own, so they can't touch your other containers.
- **Whoever can push a branch can use Jenkins' secrets**, because a branch brings its own
  pipeline. Forks are ignored. Give write access only to people you'd let deploy.
- Plugins get their newest versions when the image is built. To update:
  `docker compose -f deploy/jenkins/compose.yaml build --pull --no-cache controller`, then `make jenkins`.
