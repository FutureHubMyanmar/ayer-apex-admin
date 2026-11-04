#!/bin/sh
set -eu

PROJECT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$PROJECT_DIR"
ENV_FILE=${ENV_FILE:-.env.ec2}

if [ ! -f "$ENV_FILE" ]; then
  echo "Copy .env.ec2.example to $ENV_FILE and set the public URL and secrets first." >&2
  exit 1
fi
if grep -Eq '^(POSTGRES_PASSWORD|NEXTAUTH_SECRET|SEED_ADMIN_PASSWORD)=.*REPLACE_ME' "$ENV_FILE"; then
  echo "Replace all example secrets in $ENV_FILE before deploying." >&2
  exit 1
fi

compose() {
  docker compose --env-file "$ENV_FILE" -f compose.ec2.yml "$@"
}

compose config --quiet
# Build the large Next.js image first, without competing tool-image exports.
compose --progress plain build app
# migrate and seed deliberately share this same tools image.
compose --progress plain build migrate
compose up -d --wait --wait-timeout 120 db

# Preserve a database snapshot before any schema migration. Never remove volumes.
umask 077
mkdir -p backups
BACKUP_FILE="backups/pre-deploy-$(date -u +%Y%m%dT%H%M%SZ).dump"
compose exec -T db pg_dump -U skyhaven -d skyhaven -Fc > "$BACKUP_FILE"
echo "Database backup saved to $BACKUP_FILE"

compose run --rm --no-deps migrate
compose run --rm --no-deps seed
compose up -d --wait --wait-timeout 180 app proxy
compose ps
echo "Deployment complete. Open SITE_ADDRESS from $ENV_FILE."
