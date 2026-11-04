# Deploy Sky Haven on a new Ubuntu EC2 instance

This setup runs Next.js, PostgreSQL 16 and Caddy on one Ubuntu 24.04 LTS EC2
instance. It uses `Dockerfile.ec2` and `compose.ec2.yml`; the existing local
Docker setup is separate. No source-code mounts are used in production.

## 1. Create the server

- Start with an Ubuntu 24.04 LTS instance with at least 4 GB RAM for on-server
  builds. This is a starting recommendation, not a measured capacity guarantee.
- Use persistent EBS storage and an Elastic IP. Back up the EBS volume/database.
- In the EC2 security group allow TCP 22 from your own IP, and TCP 80/443 for
  web traffic. The database (5432) and app (3000) are not published by Compose.
- For HTTPS, point a domain's A record to the Elastic IP. Only add an AAAA
  record if IPv6 is configured and reaches this instance.

For smart-home controls, the EC2 backend must also be able to reach the building's
controller IPs through a routed private connection/VPN. A controller's LAN IP is
not reachable from EC2 just because the web application has been deployed.

## 2. Install Docker and get the source

Connect using SSH, then install Docker Engine and the Compose plugin using
[Docker's official Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/).
Use a current Compose plugin with `up --wait` support.

```bash
sudo apt-get update
sudo apt-get install -y git
sudo docker version
sudo docker compose version

git clone <YOUR_REPOSITORY_URL> ~/sky-haven-admin
cd ~/sky-haven-admin
```

If you copy the source from Windows instead, do not copy `.env`, `node_modules`,
`.next`, `.next-deploy-check`, or `.git` into the build context. Keep the
deployment shell script's LF line endings (`.gitattributes` handles this in Git).

## 3. Set production configuration

```bash
cp .env.ec2.example .env.ec2
chmod 600 .env.ec2
openssl rand -hex 32  # generate POSTGRES_PASSWORD
openssl rand -hex 32  # generate a separate NEXTAUTH_SECRET
nano .env.ec2
```

Set every value in `.env.ec2`:

| Variable | Value |
| --- | --- |
| `SITE_ADDRESS` | `https://admin.your-domain.com`; Caddy provisions/renews HTTPS |
| `POSTGRES_PASSWORD` | Random hex from above; avoid URL-reserved characters |
| `NEXTAUTH_SECRET` | A different random value from above |
| `SEED_ADMIN_EMAIL` | Your initial administrator email |
| `SEED_ADMIN_PASSWORD` | A strong initial administrator password |
| `IMAGE_TAG` | Optional release label, for example a Git commit ID |

For an initial IP-only connectivity check, use `SITE_ADDRESS=http://YOUR_ELASTIC_IP`.
Use the domain and HTTPS for normal operation. The same address configures both
Caddy and NextAuth, so no separate `NEXTAUTH_URL` value is needed in this file.

Do not commit `.env.ec2` or database backups. Keep the auth secret stable across
deployments. Changing `POSTGRES_PASSWORD` in the env file alone does not change
the password of an already initialized PostgreSQL volume.

## 4. Deploy

From the repository root:

```bash
sudo sh deploy/ec2/deploy.sh
```

The script builds the Linux images, waits for PostgreSQL, saves a pre-migration
backup, applies pending Prisma migrations, seeds reference data/admin, and starts
the app and proxy. Seeding explicitly skips demo buildings, residents and bills.
Seeding an existing administrator does not reset their password.

Open `SITE_ADDRESS` and sign in with the credentials from `.env.ec2`.
If using a domain, DNS must already point to this server and 80/443 must be
reachable for automatic certificates. Certificate provisioning can take a little
longer than container startup.

```bash
sudo docker compose --env-file .env.ec2 -f compose.ec2.yml ps
sudo docker compose --env-file .env.ec2 -f compose.ec2.yml logs --tail=100 app proxy
curl --fail https://admin.your-domain.com/api/health
```

`/api/health` returns HTTP 200 when PostgreSQL is reachable, and 503 otherwise.
It returns no database details. If deployment fails, inspect `db`/`app`/`proxy`
logs and rerun after fixing the reported error.

Use the same public URL as the mobile app's configured API base URL.

## Updates and backups

```bash
git pull --ff-only
# Optionally change IMAGE_TAG in .env.ec2 to the new release label.
sudo sh deploy/ec2/deploy.sh
```

Every deployment writes a timestamped PostgreSQL custom-format dump under
`backups/` before migrations. Store copies off the instance and verify a restore
on a separate database. These backups include uploaded files, 3D models and
panoramas because the application stores uploads in PostgreSQL. Also take regular
backups between releases; the deployment script is not a recurring backup job.

Do not run `docker compose down -v` against this stack: the named volume contains
the database. Deployments are single-instance and may briefly interrupt service.
Keep pre-deployment backups and release images; database schema changes can
require a matching database restore when reverting application versions.

## References

- [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Next.js self-hosting and reverse proxies](https://nextjs.org/docs/app/guides/self-hosting)
- [Caddy automatic HTTPS requirements](https://caddyserver.com/docs/automatic-https)
