# Deploy Sky Haven on a new Ubuntu EC2 instance

This setup runs Next.js, PostgreSQL 16 and Caddy on one Ubuntu 24.04 LTS EC2
instance. It uses `Dockerfile.ec2` and `compose.ec2.yml`; the existing local
Docker setup is separate. No source-code mounts are used in production.

The production address in this guide is **https://skyhaven.futurehubmyanmar.com**.
Caddy handles public TLS certificate issuance, HTTP-to-HTTPS redirects and renewal.

## 1. Create the server

- Start with an Ubuntu 24.04 LTS instance with at least 4 GB RAM for on-server
  builds. This is a starting recommendation, not a measured capacity guarantee.
- Use persistent EBS storage and an Elastic IP. Back up the EBS volume/database.
- In the EC2 security group allow TCP 22 from your own IP, and TCP 80/443 for
  web traffic. The database (5432) and app (3000) are not published by Compose.
- For HTTPS, point a domain's A record to the Elastic IP. Only add an AAAA
  record if IPv6 is configured and reaches this instance.

### DNS for skyhaven.futurehubmyanmar.com

In the DNS zone for `futurehubmyanmar.com`, create this record. Replace the value
with the EC2 **Elastic public IPv4**, not its private `172.31.x.x` address.

| Type | Name / Host | Value | TTL |
| --- | --- | --- | --- |
| A | `skyhaven` | Your EC2 Elastic public IPv4 | 300 seconds, or provider default |

Some providers require the full name `skyhaven.futurehubmyanmar.com` in the Name
field. Avoid conflicting A/CNAME records for the same hostname. Publish an AAAA
record only if this server has working public IPv6; otherwise leave it absent.

In the instance's attached EC2 security group, set inbound rules:

| Type | Port | Source |
| --- | --- | --- |
| SSH | TCP 22 | Your administrator public IP `/32` |
| HTTP | TCP 80 | `0.0.0.0/0` |
| HTTPS | TCP 443 | `0.0.0.0/0` |

Keep outbound internet access for DNS resolution, image downloads and certificate
issuance. If IPv6 is configured, add corresponding HTTP/HTTPS IPv6 rules.
See [AWS security group examples](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-rules-reference.html).

Check that public DNS returns the Elastic IP before starting certificate issuance:

```bash
sudo apt-get update
sudo apt-get install -y dnsutils openssl
dig @1.1.1.1 +short skyhaven.futurehubmyanmar.com A
dig @1.1.1.1 +short skyhaven.futurehubmyanmar.com AAAA
```

If UFW is already active, allow SSH before changing firewall rules, then allow
TCP 80/443 as well. EC2 security groups still need the rules above.

```bash
sudo ufw status
# Only if UFW is active:
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

For smart-home controls, the EC2 backend must also be able to reach the building's
controller IPs through a routed private connection/VPN. A controller's LAN IP is
not reachable from EC2 just because the web application has been deployed.

## 2. Install Docker and get the source

Connect using SSH, then install Docker Engine and the Compose plugin using
[Docker's official Ubuntu repository](https://docs.docker.com/engine/install/ubuntu/).
Run this block on the fresh Ubuntu instance if `docker: command not found` appears:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker version
sudo docker compose version
```

`No VM guests are running outdated hypervisor (qemu) binaries` is an informational
package-update message. It does not mean Docker was installed.

Get the source and enter its directory before the following sections:

```bash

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
| `SITE_ADDRESS` | `https://skyhaven.futurehubmyanmar.com` |
| `POSTGRES_PASSWORD` | Random hex from above; avoid URL-reserved characters |
| `NEXTAUTH_SECRET` | A different random value from above |
| `SEED_ADMIN_EMAIL` | Your initial administrator email |
| `SEED_ADMIN_PASSWORD` | A strong initial administrator password |
| `IMAGE_TAG` | Optional release label, for example a Git commit ID |
| `BUILD_HEAP_MB` | `1536` by default; keep headroom for the OS and build processes |

For an initial IP-only connectivity check, use `SITE_ADDRESS=http://YOUR_ELASTIC_IP`.
Use the domain and HTTPS for normal operation. The same address configures both
Caddy and NextAuth, so no separate `NEXTAUTH_URL` value is needed in this file.

The domain setting must be exactly:

```dotenv
SITE_ADDRESS=https://skyhaven.futurehubmyanmar.com
```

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
curl --fail https://skyhaven.futurehubmyanmar.com/api/health
```

`/api/health` returns HTTP 200 when PostgreSQL is reachable, and 503 otherwise.
It returns no database details. If deployment fails, inspect `db`/`app`/`proxy`
logs and rerun after fixing the reported error.

Use the same public URL as the mobile app's configured API base URL.

### One-click dashboard sign-in

To offer **Sign in** without typing credentials, set these optional values in `.env.ec2`.

- `DASHBOARD_QUICK_LOGIN_IP` is the fixed public egress IP of your private office network, as seen directly by Caddy. Use an exact IPv4 address with `/32` or an exact IPv6 address with `/128`.
- `DASHBOARD_QUICK_LOGIN_EMAIL` is an existing active account with the role you want to use from that network. Anyone on the configured network can sign in to this account.
- `DASHBOARD_QUICK_LOGIN_PROXY_KEY` is a separate secret generated with `openssl rand -hex 32`.

Deploy the updated app and recreate the Caddy service to apply the environment. On the office network, open the HTTPS login page and select **Sign in**. Other networks get the regular login form. Use **Sign in with email and password** to select a different account from the office network.

Caddy is the public entry point for the internal app service. It checks the direct source IP and overwrites or removes the internal sign-in header. [Caddy request matchers](https://caddyserver.com/docs/caddyfile/matchers#remote_ip) and [reverse proxy headers](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers).

## 5. Issue and verify the HTTPS certificate

The deploy script starts `proxy`, whose Caddyfile reads `SITE_ADDRESS` and proxies
to `app:3000`. With the domain set above and DNS/ports ready, Caddy requests a
public certificate from an ACME authority such as Let's Encrypt. No separate
certificate-generation command or Certbot service is needed for this stack.
See [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https).

If deploying an existing stack after changing from an IP address to the domain,
update `.env.ec2` and recreate both services so Caddy and NextAuth see the new URL:

```bash
sudo docker compose --env-file .env.ec2 -f compose.ec2.yml up -d --force-recreate app proxy
sudo docker compose --env-file .env.ec2 -f compose.ec2.yml logs --tail=100 proxy
```

Verify the redirect, trusted HTTPS connection and application health:

```bash
curl -I http://skyhaven.futurehubmyanmar.com
curl -I https://skyhaven.futurehubmyanmar.com/login
curl --fail https://skyhaven.futurehubmyanmar.com/api/health
```

The HTTP request should redirect to the HTTPS URL. The health check should return
`{"status":"ok"}`. Do not use `curl -k` for this verification: it skips trust checks.

Inspect the certificate subject, issuer and validity dates:

```bash
echo | openssl s_client \
  -connect skyhaven.futurehubmyanmar.com:443 \
  -servername skyhaven.futurehubmyanmar.com 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

The browser's certificate details should include `skyhaven.futurehubmyanmar.com`.
The mobile app's fixed API base URL is `https://skyhaven.futurehubmyanmar.com`.

### Renewal and persistent certificates

Caddy renews its managed certificates automatically while running. This Compose
stack stores certificates and ACME account state in the `caddy_data` volume
mounted at `/data`. Keep that volume across restarts, updates and reboots. There
is no separate renewal cron job to install. Check proxy logs and the certificate
dates above periodically; keep DNS and public ports working.

### If certificate issuance fails

1. Confirm the A record resolves to this instance's Elastic IP. Check for an
   incorrect AAAA record or an intervening DNS/CDN proxy.
2. Check security-group rules and any active host firewall for TCP 80/443.
3. Confirm `SITE_ADDRESS` starts with `https://`, then recreate `app proxy` as above.
4. Inspect proxy logs for the actual certificate-authority error. If DNS has CAA
   restrictions, ensure the selected authority is permitted.
5. Check whether another service already owns port 80 or 443:

   ```bash
   sudo ss -ltnp '( sport = :80 or sport = :443 )'
   ```

6. Validate Caddy's configuration without starting a second web listener:

   ```bash
   sudo docker compose --env-file .env.ec2 -f compose.ec2.yml run --rm --no-deps proxy \
     caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
   ```

   This checks configuration, not successful public certificate issuance.
   See [Caddy validate](https://caddyserver.com/docs/command-line#caddy-validate).

After correcting the cause, restart `proxy` and recheck its logs. Preserve the
certificate volume rather than deleting it and repeatedly requesting certificates.

## Build troubleshooting: missing .next/standalone or .next/static

The final Docker COPY error indicates that the builder did not produce complete
Next.js output; it does not show the underlying build error. The EC2 Dockerfile
now fixes the output directory to `.next`, limits build workers and validates
the artifacts immediately after compilation. The deploy script builds the app
before the tools image to reduce concurrent memory pressure.

For a full build log from the repository root:

```bash
sudo docker compose --env-file .env.ec2 -f compose.ec2.yml --progress plain build app
```

If this fails before artifacts appear, check the full compiler output and memory:

```bash
free -h
df -h
sudo journalctl -k --since "20 minutes ago" | grep -Ei 'out of memory|oom|killed process'
```

If the kernel reports an OOM kill, use a larger instance or build the image on
a separate Linux build machine. The final COPY error alone does not establish
that memory was the cause. Once `build app` succeeds, rerun the deploy script.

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
