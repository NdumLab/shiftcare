variable "aws_region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "us-east-1"
}

variable "app_name" {
  description = "Name prefix for AWS resources."
  type        = string
  default     = "shiftcare"
}

variable "instance_type" {
  description = "EC2 instance type."
  type        = string
  default     = "t3.small"
}

variable "root_volume_size_gb" {
  description = "Root EBS volume size in GB."
  type        = number
  default     = 30
}

variable "allowed_ssh_cidr" {
  description = "CIDR allowed to SSH to the instance. Use your public IP with /32."
  type        = string
}

variable "allowed_uptime_kuma_cidr" {
  description = "CIDR allowed to access Uptime Kuma on port 3001. Leave empty to keep it closed."
  type        = string
  default     = ""
}

variable "public_key_path" {
  description = "Path to an SSH public key to register as an EC2 key pair. Leave empty to use an existing AWS key configured manually."
  type        = string
  default     = ""
}

variable "existing_key_name" {
  description = "Existing EC2 key pair name to attach when public_key_path is empty."
  type        = string
  default     = ""
}

variable "create_eip" {
  description = "Create and associate an Elastic IP for stable DNS."
  type        = bool
  default     = true
}
