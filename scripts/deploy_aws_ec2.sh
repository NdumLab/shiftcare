#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage:
  scripts/deploy_aws_ec2.sh --host HOST --key SSH_KEY [--user ubuntu] [--env-file .env]

Copies the app to an EC2 instance and starts the production Docker Compose stack.

Examples:
  scripts/deploy_aws_ec2.sh --host 203.0.113.10 --key ~/.ssh/shiftcare-aws
  scripts/deploy_aws_ec2.sh --host shiftcare.example.com --key ~/.ssh/shiftcare-aws --env-file .env.production
USAGE
}

host=""
ssh_key=""
ssh_user="ubuntu"
env_file=".env"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --host)
      host="${2:-}"
      shift 2
      ;;
    --key)
      ssh_key="${2:-}"
      shift 2
      ;;
    --user)
      ssh_user="${2:-}"
      shift 2
      ;;
    --env-file)
      env_file="${2:-}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ -z "$host" || -z "$ssh_key" ]]; then
  usage >&2
  exit 2
fi

if [[ ! -f "$env_file" ]]; then
  echo "Environment file not found: $env_file" >&2
  exit 1
fi

ssh_target="${ssh_user}@${host}"
remote_dir="/opt/shiftcare"
ssh_opts=(-i "$ssh_key" -o StrictHostKeyChecking=accept-new)

rsync -az --delete \
  --exclude '.git' \
  --exclude '.env' \
  --exclude 'backend/.env' \
  --exclude 'backend/.venv' \
  --exclude 'backend/*.db' \
  --exclude 'backend/.pytest_cache' \
  --exclude 'backend/**/__pycache__' \
  --exclude 'frontend/node_modules' \
  --exclude 'frontend/dist' \
  --exclude 'infra/aws/ec2/.terraform' \
  --exclude 'infra/aws/ec2/*.tfstate' \
  --exclude 'infra/aws/ec2/*.tfstate.*' \
  --exclude 'infra/aws/ec2/*.tfvars' \
  --exclude '.claude' \
  -e "ssh ${ssh_opts[*]}" \
  ./ "${ssh_target}:${remote_dir}/"

scp "${ssh_opts[@]}" "$env_file" "${ssh_target}:${remote_dir}/.env"

ssh "${ssh_opts[@]}" "$ssh_target" "cd ${remote_dir} && docker compose build && docker compose up -d && docker compose ps"
