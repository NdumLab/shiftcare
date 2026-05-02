terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

data "aws_subnet" "default" {
  for_each = toset(data.aws_subnets.default.ids)

  id = each.value
}

data "aws_ec2_instance_type_offerings" "selected" {
  filter {
    name   = "instance-type"
    values = [var.instance_type]
  }

  location_type = "availability-zone"
}

data "aws_ssm_parameter" "ubuntu_ami" {
  name = "/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id"
}

locals {
  compatible_availability_zones = toset(data.aws_ec2_instance_type_offerings.selected.locations)
  compatible_subnet_ids = [
    for subnet in data.aws_subnet.default : subnet.id
    if contains(local.compatible_availability_zones, subnet.availability_zone)
  ]
}

resource "aws_key_pair" "deployer" {
  count = var.public_key_path == "" ? 0 : 1

  key_name   = "${var.app_name}-deployer"
  public_key = file(pathexpand(var.public_key_path))
}

resource "aws_security_group" "app" {
  name        = "${var.app_name}-ec2"
  description = "ShiftCare EC2 access"
  vpc_id      = data.aws_vpc.default.id

  tags = {
    Name = "${var.app_name}-ec2"
  }
}

resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = var.allowed_ssh_cidr
  from_port         = 22
  ip_protocol       = "tcp"
  to_port           = 22
  description       = "SSH from operator IP"
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 80
  ip_protocol       = "tcp"
  to_port           = 80
  description       = "HTTP for Caddy ACME redirect"
}

resource "aws_vpc_security_group_ingress_rule" "https" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 443
  ip_protocol       = "tcp"
  to_port           = 443
  description       = "HTTPS"
}

resource "aws_vpc_security_group_ingress_rule" "uptime_kuma" {
  count = var.allowed_uptime_kuma_cidr == "" ? 0 : 1

  security_group_id = aws_security_group.app.id
  cidr_ipv4         = var.allowed_uptime_kuma_cidr
  from_port         = 3001
  ip_protocol       = "tcp"
  to_port           = 3001
  description       = "Uptime Kuma from operator IP"
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Outbound internet access"
}

resource "aws_instance" "app" {
  ami                         = data.aws_ssm_parameter.ubuntu_ami.value
  instance_type               = var.instance_type
  subnet_id                   = local.compatible_subnet_ids[0]
  vpc_security_group_ids      = [aws_security_group.app.id]
  key_name                    = var.public_key_path != "" ? aws_key_pair.deployer[0].key_name : (var.existing_key_name != "" ? var.existing_key_name : null)
  associate_public_ip_address = true
  user_data_replace_on_change = true
  user_data = templatefile("${path.module}/user_data.sh.tpl", {
    app_name = var.app_name
  })

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }

  root_block_device {
    volume_size = var.root_volume_size_gb
    volume_type = "gp3"
    encrypted   = true
  }

  tags = {
    Name = var.app_name
  }
}

resource "aws_eip" "app" {
  count = var.create_eip ? 1 : 0

  domain = "vpc"

  tags = {
    Name = var.app_name
  }
}

resource "aws_eip_association" "app" {
  count = var.create_eip ? 1 : 0

  allocation_id = aws_eip.app[0].id
  instance_id   = aws_instance.app.id
}
