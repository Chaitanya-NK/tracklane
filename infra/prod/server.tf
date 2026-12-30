# The server, in a small network of its own (which costs nothing).
resource "aws_vpc" "main" {
  cidr_block           = "10.30.0.0/24"
  enable_dns_hostnames = true
  tags                 = { Name = "tracklane-prod" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "tracklane-prod" }
}

resource "aws_subnet" "main" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.30.0.0/26"
  availability_zone = "${var.region}a"
  tags              = { Name = "tracklane-prod" }
}

resource "aws_route_table" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "tracklane-prod" }

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table_association" "main" {
  subnet_id      = aws_subnet.main.id
  route_table_id = aws_route_table.main.id
}

resource "aws_security_group" "server" {
  name        = "tracklane-server"
  description = "What may reach the Tracklane server"
  vpc_id      = aws_vpc.main.id
  tags        = { Name = "tracklane-prod" }
}

# SSH accepts only the keys in var.ssh_keys and no passwords. It is open to all addresses,
# because a laptop's address changes all the time. UDP 443 is HTTP/3.
resource "aws_vpc_security_group_ingress_rule" "server" {
  for_each = {
    ssh   = { port = 22, protocol = "tcp" }
    http  = { port = 80, protocol = "tcp" }
    https = { port = 443, protocol = "tcp" }
    http3 = { port = 443, protocol = "udp" }
  }

  security_group_id = aws_security_group.server.id
  description       = each.key
  ip_protocol       = each.value.protocol
  from_port         = each.value.port
  to_port           = each.value.port
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "server" {
  security_group_id = aws_security_group.server.id
  description       = "everything"
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}

# Ubuntu 24.04 for Arm, from Canonical.
data "aws_ami" "ubuntu" {
  owners      = ["099720109477"]
  most_recent = true

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-arm64-server-*"]
  }
}

resource "aws_instance" "server" {
  ami                     = data.aws_ami.ubuntu.id
  instance_type           = var.instance_type
  subnet_id               = aws_subnet.main.id
  vpc_security_group_ids  = [aws_security_group.server.id]
  iam_instance_profile    = aws_iam_instance_profile.server.name
  disable_api_termination = true
  tags                    = { Name = "tracklane-prod" }
  volume_tags             = { Name = "tracklane-prod", Project = "tracklane" }

  user_data = join("\n", ["#cloud-config", yamlencode({
    hostname            = "tracklane"
    ssh_authorized_keys = var.ssh_keys
    ssh_pwauth          = false
  })])

  # "unlimited" could cost extra when the server is busy for hours.
  credit_specification {
    cpu_credits = "standard"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = var.disk_gb
    encrypted   = true
  }

  # Containers ask here for the server's role, and they are one hop away.
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  # A newer image or another key must not replace the server: its disk holds the data.
  lifecycle {
    ignore_changes = [ami, user_data]
  }
}

# The address stays the same when the server stops and starts again.
resource "aws_eip" "server" {
  domain     = "vpc"
  tags       = { Name = "tracklane-prod" }
  depends_on = [aws_internet_gateway.main]
}

resource "aws_eip_association" "server" {
  allocation_id = aws_eip.server.id
  instance_id   = aws_instance.server.id
}

# No budget here: the account's budget lives in Migration Rehearsal (infra/prod there).
# Raise its monthly_budget when this server starts, or it warns every month.
