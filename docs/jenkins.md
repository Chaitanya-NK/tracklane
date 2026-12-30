# Jenkins

Tracklane is checked and deployed by the **shared Jenkins** on your machine, which serves
every project: [Chaitanya-NK/jenkins-shared-library](https://github.com/Chaitanya-NK/jenkins-shared-library).
That repository holds Jenkins itself, its secrets (AWS `jenkins/ci`) and the pipeline code.
This repository holds only `Jenkinsfile`, which lists Tracklane's checks.

| Job                        | When                         | What                                                                                                 |
| -------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Tracklane → CI**         | Every commit on every branch | All checks; GitHub shows the result next to the commit.                                              |
| **Tracklane → Production** | When you start it            | All checks on `main`, the Arm image, a scan, **your approval**, the deployment and a live smoke test |

If the new version fails its smoke test, **Production** puts the previous version back.
GitHub Actions keeps running too, until Jenkins has proven itself.

## What a commit must pass

1. Format, lint, types and unit tests
2. Shell scripts (ShellCheck) and Terraform (`fmt`, `validate`)
3. No secret anywhere in the Git history (gitleaks)
4. No known high or critical vulnerability in production dependencies (`pnpm audit`)
5. End-to-end: migrations apply, the schema matches them, the seed loads, the app builds,
   and the Playwright suite passes against a real Postgres
6. (Production; GitHub Actions on every push to main) The `linux/arm64` image builds and has no critical vulnerability
   with a fix (Trivy)

Each is a command of `scripts/ci.sh`, so you can run it without Jenkins: `scripts/ci.sh web`.
To change the list, edit `Jenkinsfile`.

## Releases

Production's stages: **Choose the version → Check and build → Approve → Publish → Deploy →
Smoke test → Release**. A release is a tag `vX.Y.Z`, an image `ghcr.io/chaitanya-nk/tracklane:vX.Y.Z`,
and a GitHub Release with notes grouped from the commit subjects since the version before
(`feat:` → Features, `fix:` → Fixes, `!` → Breaking changes). Write commit subjects for people.

Each image knows which build it is: version, commit, Production run number and build time.
`/api/health` reports them, and the user menu shows "Tracklane v0.2.0 · build 7" (hover for the
commit and time).

The **Smoke test** stage (`scripts/smoke.sh`) checks the live site from outside, and each check
shows in the run's **Tests** tab:

- it runs this version, commit and build; the database answers
- the health check answers within 2 s, and the sign-in page within 3 s
- sign-in, the REST API, live updates and the app manifest behave as they should
- HTTP leads to HTTPS, the certificate is good for 14 more days, and the security headers are set

If any check fails, the version before comes back and there is no GitHub Release.

## Every day

In your clone of jenkins-shared-library:

```bash
make up      # start it, or apply new settings
make stop    # stop it, and keep its data
```

It's at <http://jenkins.localhost:18081>, user `admin`, folder **Tracklane**.

**To deploy:** **Tracklane → Production → Build with Parameters**, choose patch/minor/major.
When the checks pass, it waits up to a day for you to press **Deploy**. To put an older
version back, start it with that version in `EXISTING`.

**While your machine is off, nothing is checked or deployed.**

## Set it up

Follow the README of jenkins-shared-library: `make secrets` (or `make import FROM=rehearsal/ci`
if Migration Rehearsal's Jenkins ran before), then `make up`. Tracklane is already in its
`jenkins/projects.txt`. The server must know Jenkins' public key, `make key` there, which
step 3 of [aws.md](aws.md) puts in Terraform.
