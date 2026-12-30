# The server gets its access to AWS from this role. There is no user and no key on the
# server that somebody could steal.
data "aws_iam_policy_document" "server_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "server" {
  name               = "tracklane-prod"
  description        = "What the Tracklane production server may do."
  assume_role_policy = data.aws_iam_policy_document.server_trust.json
}

data "aws_iam_policy_document" "server" {
  statement {
    sid       = "ReadSecret"
    actions   = ["secretsmanager:DescribeSecret", "secretsmanager:GetSecretValue"]
    resources = [aws_secretsmanager_secret.prod.arn]
  }

  statement {
    sid       = "ListBackups"
    actions   = ["s3:ListBucketVersions", "s3:ListBucket"]
    resources = [aws_s3_bucket.backups.arn]
  }

  # Add new versions and read old ones; never delete.
  statement {
    sid     = "AddAndReadBackups"
    actions = ["s3:PutObject", "s3:GetObject", "s3:GetObjectVersion"]
    resources = [
      "${aws_s3_bucket.backups.arn}/tracklane.dump",
      "${aws_s3_bucket.backups.arn}/uploads.tar.gz",
    ]
  }

  statement {
    sid       = "SendEmail"
    actions   = ["ses:SendEmail", "ses:SendRawEmail"]
    resources = ["arn:aws:ses:${var.region}:${var.account_id}:identity/*"]

    condition {
      test     = "StringEquals"
      variable = "ses:FromAddress"
      values   = [var.sender]
    }
  }

  # A session copied off the server is useless elsewhere. The second condition leaves out
  # calls that AWS makes on our behalf, such as decrypting the secret.
  statement {
    sid       = "OnlyFromTheServer"
    effect    = "Deny"
    actions   = ["*"]
    resources = ["*"]

    condition {
      test     = "NotIpAddress"
      variable = "aws:SourceIp"
      values   = ["${aws_eip.server.public_ip}/32"]
    }

    condition {
      test     = "Bool"
      variable = "aws:ViaAWSService"
      values   = ["false"]
    }
  }
}

resource "aws_iam_role_policy" "server" {
  name   = "server"
  role   = aws_iam_role.server.id
  policy = data.aws_iam_policy_document.server.json
}

resource "aws_iam_instance_profile" "server" {
  name = "tracklane-prod"
  role = aws_iam_role.server.name
}
