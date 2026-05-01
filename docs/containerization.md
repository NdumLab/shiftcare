# Containerization

ShiftCare has two Compose workflows:

- `docker-compose.dev.yml` for local development with hot reload
- `docker-compose.yml` for production-style runs with Caddy, Nginx, FastAPI, Postgres, backups, and Uptime Kuma

## Build Images

```bash
docker compose build backend frontend
```

This produces:

- `shiftcare-backend:latest`
- `shiftcare-frontend:latest`

## Local Development

Start the development stack:

```bash
docker compose -f docker-compose.dev.yml up --build
```

Open:

```text
http://localhost:5173
```

The frontend dev server proxies `/api` to the backend service. The backend runs with reload enabled on port `8000`.

Stop the stack:

```bash
docker compose -f docker-compose.dev.yml down
```

The development stack uses the Compose project name `shiftcare-dev`. The production-style stack uses `shiftcare-prod`, so their containers and volumes stay separate.

Reset the local development database:

```bash
docker compose -f docker-compose.dev.yml down -v
```

## Production-Style Local Run

Create an environment file:

```bash
cp .env.example .env
openssl rand -hex 32
```

Edit `.env` and set:

```env
POSTGRES_PASSWORD=<long random password>
SECRET_KEY=<openssl output>
APP_HOST=localhost
ALLOWED_ORIGINS=https://localhost
APP_URL=https://localhost
SMTP_HOST=<smtp host>
SMTP_PASSWORD=<smtp password>
FROM_EMAIL=noreply@example.com
```

Start the stack:

```bash
docker compose up --build -d
```

Open:

```text
https://localhost
```

Caddy will use a local certificate for `localhost`. Browsers may ask you to trust it.

Run demo seed data:

```bash
docker compose exec backend python seed.py
```

Stop:

```bash
docker compose down
```

Stop and remove volumes:

```bash
docker compose down -v
```

## Health Checks

```bash
docker compose ps
curl -k https://localhost/health
docker compose logs --tail=100 backend
```

## Images And Runtime Roles

- `backend/Dockerfile`: Python 3.11, installs the FastAPI app, runs Alembic migrations, then starts Gunicorn with Uvicorn workers.
- `frontend/Dockerfile`: builds the React app with Node 22, then serves static assets through Nginx.
- `frontend/nginx.conf`: serves the SPA and proxies `/api` plus `/health` to the backend.
- `deploy/Caddyfile`: public reverse proxy with HTTPS and gzip/zstd compression.
