terraform {
  # 1.11 and later can lock the state in S3 itself.
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.60"
    }
  }

  # The same bucket as Migration Rehearsal (it belongs to Atrium); Tracklane has its own
  # folder in it. A backend cannot use variables.
  backend "s3" {
    bucket       = "atrium-tfstate-chaitanya-nk"
    key          = "tracklane/prod/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region

  # With the credentials of another account, Terraform stops before it does anything.
  allowed_account_ids = [var.account_id]

  default_tags {
    tags = {
      Project   = "tracklane"
      ManagedBy = "terraform"
      Env       = "prod"
    }
  }
}
