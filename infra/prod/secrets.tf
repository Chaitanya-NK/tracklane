# Secrets live in AWS Secrets Manager. Terraform makes them but never sees their values,
# because everything that it knows ends up in the state. Each is one JSON object of
# environment variables; scripts/secrets.sh reads and writes them.

# What the production server needs: database password, auth secret, OAuth apps...
resource "aws_secretsmanager_secret" "prod" {
  name        = "tracklane/prod"
  description = "Tracklane in production: database, sign-in secrets, OAuth apps and the registry token."

  lifecycle {
    prevent_destroy = true
  }
}

# Jenkins' own secrets (jenkins/ci) belong to Chaitanya-NK/jenkins-shared-library.
