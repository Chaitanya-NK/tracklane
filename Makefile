# Production and Jenkins commands. Everyday development uses pnpm (see README.md).
# Load .env first in each terminal: set -a; source .env; set +a
SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help aws-login jenkins jenkins-secrets jenkins-stop jenkins-key deploy server-setup server-secrets server-trust server-status server-logs server-backup server-restore

help: ## Show this list
	@grep -hE '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

aws-login: ## Sign in to AWS (for secrets and Terraform)
	@AWS_CONFIG_FILE="$${TRACKLANE_AWS_CONFIG_FILE:-$$HOME/.aws/config}" aws sso login --profile "$${TRACKLANE_AWS_PROFILE:-atrium-infra}"

jenkins: ## Start Jenkins, or apply new settings
	@scripts/jenkins.sh up

jenkins-secrets: ## Type in the secrets of Jenkins
	@scripts/jenkins.sh secrets

jenkins-stop: ## Stop Jenkins and keep its data
	@scripts/jenkins.sh stop

jenkins-key: ## Print the public key Jenkins uses to log in to the server
	@scripts/jenkins.sh key

deploy: ## Start a published version on the server: make deploy VERSION=v0.1.0
	@scripts/server.sh deploy "$(VERSION)"

server-setup: ## Prepare a new server
	@scripts/server.sh setup

server-secrets: ## Type in the secrets of production
	@scripts/server.sh secrets

server-trust: ## Write down the SSH keys of a new server
	@scripts/server.sh trust

server-status: ## What runs on the server, and its backups
	@scripts/server.sh status

server-logs: ## The last lines of the server's logs
	@scripts/server.sh logs

server-backup: ## Save a backup now
	@scripts/server.sh backup

server-restore: ## Go back to a backup: make server-restore BACKUP=latest
	@scripts/server.sh restore "$(BACKUP)"
