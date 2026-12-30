output "address" {
  description = "For the A record of tracklane.chaitanya-nk.com."
  value       = aws_eip.server.public_ip
}

output "backup_bucket" {
  description = "BACKUP_BUCKET in deploy/server/prod.env."
  value       = aws_s3_bucket.backups.bucket
}

output "role_arn" {
  description = "The role of the server."
  value       = aws_iam_role.server.arn
}
