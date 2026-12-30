# The machine that runs the builds, with every tool scripts/ci.sh needs. Tools come from
# their official images, each with a fixed version.
FROM jenkins/ssh-agent:latest-jdk21

RUN apt-get update -q \
  && apt-get install -qy --no-install-recommends build-essential curl jq openssl \
  && rm -rf /var/lib/apt/lists/*

COPY --from=node:22 /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22 /usr/local/lib/node_modules /usr/local/lib/node_modules
COPY --from=docker:29-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker:29-cli /usr/local/libexec/docker/cli-plugins /usr/local/libexec/docker/cli-plugins
COPY --from=hashicorp/terraform:1.17.3 /bin/terraform /usr/local/bin/terraform
COPY --from=koalaman/shellcheck:v0.11.0 /bin/shellcheck /usr/local/bin/shellcheck
COPY --from=zricethezav/gitleaks:v8.30.1 /usr/bin/gitleaks /usr/local/bin/gitleaks
COPY --from=aquasec/trivy:0.77.0 /usr/local/bin/trivy /usr/local/bin/trivy

# Builds start with the normal PATH, so everything gets a link in a folder of it.
# Chromium for the end-to-end tests, with its system libraries, at the version that
# apps/web uses.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
  && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
  && npm install --global pnpm@10.28.0 \
  && npx --yes playwright@1.63.0 install --with-deps chromium \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /ci/tmp /ci/cache \
  && chown -R jenkins:jenkins /ci /ms-playwright \
  && for tool in node pnpm docker terraform shellcheck gitleaks trivy; do command -v "$tool" || exit 1; done
