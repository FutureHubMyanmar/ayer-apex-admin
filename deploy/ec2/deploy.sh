#!/bin/sh
set -eu

PROJECT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$PROJECT_DIR"
ENV_FILE=${ENV_FILE:-.env.ec2}

if [ ! -f "$ENV_FILE" ]; then
  echo "Copy .env.ec2.example to $ENV_FILE and set the public URL and secrets first." >&2
  exit 1
fi
if grep -Eq '^(DATABASE_URL|NEXTAUTH_SECRET|SEED_ADMIN_PASSWORD)=.*REPLACE_ME' "$ENV_FILE"; then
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

# Database is hosted on a remote EC2 instance (13.212.222.236).
# Local database service and local pg_dump are skipped here.
# Ensure remote database backups are configured on the database host.

compose run --rm --no-deps migrate
compose run --rm --no-deps seed
compose up -d --wait --wait-timeout 180 app proxy
compose ps
echo "Deployment complete. Open SITE_ADDRESS from $ENV_FILE."
