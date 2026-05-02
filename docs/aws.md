# AWS Deployment

This project is containerized and ready to run on AWS. The first deployment target is a single EC2 instance running Docker Compose. It is simple, low-friction, and matches the current app architecture.

For production with sensitive data, the next step after this single-instance setup is moving Postgres to RDS and backups to S3.

## What This Adds

- Terraform in `infra/aws/ec2` to create:
  - Ubuntu 24.04 EC2 instance
  - Security group for SSH, HTTP, HTTPS, and optional Uptime Kuma access
  - Optional Elastic IP
  - Docker Engine and Docker Compose plugin installed through EC2 user data
- Deployment script:
  - `scripts/deploy_aws_ec2.sh`
  - Copies the app to `/opt/shiftcare`
  - Copies a selected env file to `/opt/shiftcare/.env`
  - Builds and starts the production Compose stack

## Prerequisites

Install:

- Terraform
- AWS CLI v2
- An AWS account with permission to manage EC2, security groups, key pairs, Elastic IPs, and SSM parameter reads

Configure AWS credentials:

```bash
aws configure
```

Create an SSH key:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/shiftcare-aws
```

## Provision EC2

```bash
cd infra/aws/ec2
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars`:

```hcl
aws_region       = "us-east-1"
allowed_ssh_cidr = "YOUR_PUBLIC_IP/32"
public_key_path  = "~/.ssh/shiftcare-aws.pub"
```

If you already have an EC2 key pair, set `public_key_path = ""` and set `existing_key_name`.

Apply:

```bash
terraform init
terraform plan
terraform apply
```

Get the public IP:

```bash
terraform output public_ip
```

Point DNS at that IP before starting the app if you want Caddy to get a public TLS certificate immediately.

## Prepare Production Env

From the repo root:

```bash
cp .env.example .env.production
openssl rand -hex 32
```

Edit `.env.production`:

```env
POSTGRES_PASSWORD=<long random password>
SECRET_KEY=<openssl output>
APP_HOST=shiftcare.example.com
ALLOWED_ORIGINS=https://shiftcare.example.com
APP_URL=https://shiftcare.example.com
SMTP_HOST=<smtp host>
SMTP_USER=<smtp user>
SMTP_PASSWORD=<smtp password>
FROM_EMAIL=noreply@shiftcare.example.com
```

## Deploy The App

```bash
scripts/deploy_aws_ec2.sh \
  --host <terraform-public-ip-or-domain> \
  --key ~/.ssh/shiftcare-aws \
  --env-file .env.production
```

Seed demo data only if this is not real production:

```bash
ssh -i ~/.ssh/shiftcare-aws ubuntu@<host>
cd /opt/shiftcare
docker compose exec backend python seed.py
```

## Verify

```bash
curl -I https://shiftcare.example.com/
curl https://shiftcare.example.com/health
```

On the server:

```bash
cd /opt/shiftcare
docker compose ps
docker compose logs --tail=100 backend
docker compose logs --tail=100 caddy
```

## Tear Down

Destroy AWS infrastructure:

```bash
cd infra/aws/ec2
terraform destroy
```

This removes the EC2 instance and Elastic IP. Local Docker volumes on the instance are destroyed with the instance, so export data first if it matters.
