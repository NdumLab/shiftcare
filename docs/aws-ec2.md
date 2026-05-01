# AWS EC2 Deployment

This runbook deploys ShiftCare to one EC2 instance with Docker Compose:

- Caddy on ports `80` and `443` for public traffic and automatic HTTPS
- Nginx frontend container serving the React build
- FastAPI backend container
- PostgreSQL container with a persistent Docker volume
- Scheduled local PostgreSQL backup volume
- Optional Uptime Kuma on port `3001`

For production with real client data, use RDS PostgreSQL and off-host backups. The single-instance layout is the fastest MVP deployment, but the database volume still lives on the EC2 host.

## 1. Launch EC2

Use Ubuntu 24.04 LTS or another current Ubuntu LTS AMI.

Suggested minimum:

- Demo/small pilot: `t3.small` or `t4g.small`
- Heavier testing: `t3.medium` or `t4g.medium`
- Storage: 30 GB gp3 EBS minimum

Security group inbound rules:

| Type | Port | Source |
| --- | ---: | --- |
| SSH | 22 | Your current IP only |
| HTTP | 80 | `0.0.0.0/0`, `::/0` |
| HTTPS | 443 | `0.0.0.0/0`, `::/0` |
| Custom TCP | 3001 | Your current IP only, or omit and use an SSH tunnel |

Do not expose Postgres (`5432`) publicly.

## 2. Point DNS

Create an `A` record for your domain pointing to the EC2 public IPv4 address.

Example:

```text
shiftcare.example.com -> 203.0.113.10
```

Wait until DNS resolves before starting Caddy if you want automatic HTTPS on first boot.

## 3. Prepare The Server

SSH to the instance:

```bash
ssh -i path/to/key.pem ubuntu@your-ec2-public-ip
```

Install Docker Engine and the Compose plugin:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Log out and back in so the `docker` group applies.

## 4. Copy The Project

From your local machine:

```bash
rsync -az --exclude node_modules --exclude frontend/dist --exclude backend/.venv \
  /home/henry/shiftcare/ ubuntu@your-ec2-public-ip:/opt/shiftcare/
```

Or clone the repository on the EC2 instance if this project is in Git.

## 5. Configure Environment

On EC2:

```bash
cd /opt/shiftcare
cp .env.example .env
openssl rand -hex 32
```

Edit `.env`:

```bash
nano .env
```

Set at minimum:

```env
POSTGRES_PASSWORD=<long random password>
SECRET_KEY=<output from openssl rand -hex 32>
APP_HOST=shiftcare.example.com
ALLOWED_ORIGINS=https://shiftcare.example.com
APP_URL=https://shiftcare.example.com
FROM_EMAIL=noreply@shiftcare.example.com
SMTP_HOST=<real SMTP host>
SMTP_USER=<real SMTP user or API key>
SMTP_PASSWORD=<real SMTP password>
```

Keep `DATABASE_URL` aligned with `POSTGRES_PASSWORD`:

```env
DATABASE_URL=postgresql://shiftcare:<same password>@postgres:5432/shiftcare
```

## 6. Start The App

```bash
docker compose build
docker compose up -d
docker compose ps
```

The backend container runs Alembic migrations on startup.

For initial demo data only:

```bash
docker compose exec backend python seed.py
```

Do not run the seed command for a real production tenant unless you want the demo users.

## 7. Verify

```bash
curl -I https://shiftcare.example.com/
curl https://shiftcare.example.com/health
docker compose logs --tail=100 backend
docker compose logs --tail=100 caddy
```

Open:

```text
https://shiftcare.example.com
```

## 8. Operations

Update deployment:

```bash
cd /opt/shiftcare
docker compose build
docker compose up -d
docker image prune -f
```

Manual database backup:

```bash
docker compose run --rm db-backup /backup/backup_postgres.sh
```

View logs:

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f caddy
```

Restart:

```bash
docker compose restart
```

Uptime Kuma:

```text
http://shiftcare.example.com:3001
```

Restrict port `3001` to your IP in the EC2 security group, or remove the port from `docker-compose.yml` and access it through an SSH tunnel.
