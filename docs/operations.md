# ShiftCare Operations

## Public HTTPS

Production traffic enters through the `caddy` service in `docker-compose.yml`.
Caddy listens on `HTTP_PORT` and `HTTPS_PORT`, proxies to the internal frontend
container, and obtains TLS certificates automatically when `APP_HOST` points at
the server.

Set these in `.env`:

```env
APP_HOST=your-domain.example
APP_URL=https://your-domain.example
ALLOWED_ORIGINS=https://your-domain.example
```

## SMTP

Production requires real SMTP settings in `.env`. For most providers on port `587`, use:

```env
SMTP_HOST=smtp.provider.example
SMTP_PORT=587
SMTP_USER=your-username-or-api-key
SMTP_PASSWORD=your-smtp-secret
SMTP_USE_TLS=false
SMTP_START_TLS=true
FROM_EMAIL=noreply@your-domain.example
APP_URL=https://your-domain.example
```

For implicit TLS on port `465`, use:

```env
SMTP_PORT=465
SMTP_USE_TLS=true
SMTP_START_TLS=false
```

The app refuses to start in `ENVIRONMENT=production` without SMTP host, password, a non-local sender address, a strong `SECRET_KEY`, and a non-localhost `APP_URL`.

## Backups

The production Compose file includes a `db-backup` service that writes compressed custom-format PostgreSQL dumps to the `postgres_backups` volume.

Defaults:

```env
BACKUP_SCHEDULE_SECONDS=86400
BACKUP_RETENTION_DAYS=14
```

Manual backup:

```bash
docker compose run --rm db-backup /backup/backup_postgres.sh
```

Restore into an empty database:

```bash
gunzip -c backup.dump.gz > backup.dump
docker compose exec -T postgres pg_restore \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  --clean \
  --if-exists \
  /path/in/container/backup.dump
```

For real production, also copy backup files off the host to object storage or another machine. A local Docker volume is not enough for disaster recovery.

## Monitoring

The production Compose file includes:

- Backend container health check against `GET /health`
- Frontend/Nginx health check against `/health`
- Uptime Kuma on `UPTIME_KUMA_PORT` for external-style uptime checks

After deployment, open Uptime Kuma and create monitors for:

- `https://your-domain.example/health`
- `https://your-domain.example/api/notifications/badge` with auth disabled only if you add a public status endpoint; otherwise monitor `/health`
- SMTP password-reset workflow manually after every credential rotation

Configure Uptime Kuma alerts to email, Slack, or another on-call channel. The service stores its state in the `uptime_kuma_data` volume.
