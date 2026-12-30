variable "region" {
  description = "Where everything lives."
  type        = string
  default     = "ap-south-1"
}

variable "account_id" {
  description = "The only AWS account that this may touch."
  type        = string
  default     = "940482445599"
}

variable "sender" {
  description = "The only address that may send email. The domain is verified in SES already (Atrium)."
  type        = string
  default     = "tracklane@chaitanya-nk.com"
}

variable "instance_type" {
  description = "The size of the server: Arm (Graviton), 2 vCPUs, 2 GB. The t4g free trial covers one t4g.small per account, which Migration Rehearsal uses, so this one is billed."
  type        = string
  default     = "t4g.small"
}

variable "disk_gb" {
  description = "The server's disk: the system, Docker images, the database and uploaded files."
  type        = number
  default     = 20
}

variable "ssh_keys" {
  description = "The public keys that may log in to the server: yours, and Jenkins' (make key in jenkins-shared-library)."
  type        = list(string)

  validation {
    condition     = length(var.ssh_keys) > 0 && alltrue([for key in var.ssh_keys : startswith(key, "ssh-ed25519 ")])
    error_message = "Give public keys that start with ssh-ed25519."
  }
}
