# Sky Haven Admin

Condominium management system (Next.js 16 + Mantine + Prisma + PostgreSQL).

Every module is backed by PostgreSQL: property, residents, billing, maintenance,
parking, visitors, amenities, communication, staff, documents, reports, master
settings, settings, and user management. Each list page supports add, edit,
and delete.

## Requirements

- Node.js 20.19+, 22.13+, or a newer supported LTS release
- PostgreSQL 14+

## Setup

```bash
npm install
cp .env.example .env          # local npm run dev settings; set NEXTAUTH_SECRET
createdb skyhaven             # or create the database in pgAdmin
npm run db:setup              # create tables + seed roles, lookups and the admin user
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env`. The example assumes
PostgreSQL is reachable at `localhost:5432`.

Open http://localhost:3000 and sign in with the email and password configured
by `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`. Set both before setup.
**Change the password after the first login** in User Management.

### MAX Residence demo

Both seed modes use the existing migrated local database in DATABASE_URL.
Use `npm run db:seed` for the small dataset or `npm run db:seed -- --full-plan` for 434 homes.
For local one-click admin sign-in, use the full plan in `max_residence_demo_full`.
Set `MAX_DEMO_AUTO_LOGIN=1` and `NEXTAUTH_URL=http://127.0.0.1:3000` in .env.local.
Run `npm run dev -- -H 127.0.0.1 -p 3000` and select **Sign in** on /login.
Sign-in uses the existing admin password from MAX_DEMO_ADMIN_PASSWORD or the local
login file at .local/max_residence_demo_full-login.txt. No reseeding is required.
Keep this demo on loopback. Anyone using this local page can sign in as admin.
Other demo databases use .local/<database>-login.txt.
The app setup command and Prisma's default seed use reference-only mode.

If the database is empty and no admin was seeded, the first account created at
`/register` becomes Super Admin. Later registrations are created as **Pending**,
and an admin must activate them in User Management → Users.

## Scripts

### AYA Pay test portal

Apply migrations (`npm run db:migrate`), run `npx prisma generate`, then start
`npm run dev:host`. Connect the mobile app to this server's LAN address. On an
unpaid invoice, maintenance fee or utility bill select **FuturePay** in **Pay with**,
then tap **Pay** to open the portal.
The WebView asks for a test Myanmar phone number. The app shows the six digit OTP
in a native **FuturePay verification code** notification, then the resident types
it into the portal. The portal never displays the code. Allow notification
permission when opening FuturePay. No SMS is sent, no Firebase account is needed,
and no money moves. This is a local notification while the checkout is open;
delivery to a closed app would require a separate push service.

On confirmation the server atomically records a Completed payment with a
UUID transaction ID and marks the bill Paid. Admin's Billing → Payments table
shows **AYA Pay**, the transaction ID and a test label. Historical portal references
keep their original values in storage and display without the `DEMO-` prefix. Billing screens refresh
every five seconds while open. These demo records affect the connected database
and financial totals, so use a demo database/bills. The manual receipt payment API
still uses the existing Pending Review flow; its mobile form is temporarily hidden.

New payments from admin, mobile transfer reporting and FuturePay share the
`PAY-{YEAR}-NNN` sequence. Previously issued payment codes remain unchanged.

The portal is enabled by default in development. Production builds disable it
unless `DEMO_PAYMENT_PORTAL_ENABLED=true` is explicitly set. Set it to `false` to
hide/disable it everywhere. Checkout links expire after 15 minutes; OTPs after
three minutes, with five incorrect attempts allowed. Closing/cancelling before
confirmation creates no payment. Retrying a completed session returns its
original transaction rather than charging twice.

API contract (all JSON responses; errors use `{ error: string }`):

| Endpoint | Authentication and behavior |
| --- | --- |
| `GET /api/mobile/payment-portal` | Resident bearer token; `{ enabled, demo }` |
| `POST /api/mobile/payment-portal` | Resident bearer token, `{ kind, billId }`; returns `{ sessionId, checkoutPath, expiresAt }` for that resident's unit only |
| `GET /api/mobile/payment-portal/:id` | Owning resident bearer token; persisted session/payment/bill status and transaction ID |
| `POST /api/payment/demo` | Scoped short-lived token, `{ token, action, phone?, otp? }`; actions `view`, `otp`, `confirm`, `cancel`. Only `otp` returns a `demoOtp` and `otpExpiresAt`, forwarded by the WebView to the native notification service |

The WebView receives a single-bill capability in a URL fragment, never the
resident login token. Its close message triggers an authenticated server status
check; a browser message alone cannot mark a bill Paid. For real payments replace
the simulator with a gateway and verified server-to-server payment confirmation.

The OTP bridge scopes messages to the current checkout and accepts only live six
digit codes. The app acknowledges notification delivery before the portal shows
the OTP input. Codes are cleared on expiry, cancellation, success or closing the
portal. Rebuild/reinstall the mobile app after adding the notifications plugin;
hot reload alone does not register the native plugin.

Run `npm run test:demo-payments` against a migrated local database for the API and
PostgreSQL regression checks. It creates uniquely named temporary units,
residents, bills and payments and removes them afterwards. `TEST_DATABASE_URL`
can select a separate migrated test database. Mobile checks live in
`test/payment_portal_test.dart` (`flutter test test/payment_portal_test.dart`).
Set `TEST_PAYMENT_ORIGIN` to a locally running demo-enabled server to also send
the route checks and successful checkout confirmations over HTTP.

| Script               | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Development server with Turbopack                    |
| `npm run dev:host`   | Turbopack development server on all interfaces       |
| `npm run dev:webpack` | Development server with Webpack                     |
| `npm run build`      | Production build with Webpack                        |
| `npm run db:migrate` | Apply migrations (`prisma migrate deploy`)          |
| `npm run db:seed`    | Create or verify the separate local MAX demo database |
| `npm run db:setup`   | Migrate the configured database and seed reference data and admin |
| `npm run dist`       | Build the Windows desktop installer (Electron)      |

After changing `prisma/schema.prisma`, create a migration with
`npx prisma migrate dev --name <change>`.

## How it fits together

- `prisma/schema.prisma`: all tables. Records get readable codes (`INV-2026-001`, `RES-004`, ...) from the `Counter` table.
- `src/lib/server/resources/*`: one entry per module. Each entry holds the validation schema (zod), the Prisma includes, business rules, and how a record is turned into the row a page shows.
- `src/app/api/resources/[resource]`: generic REST API (`GET`/`POST`, and `GET`/`PATCH`/`DELETE` on `/[id]`). It checks the signed-in user's role and writes every change to the access log.
- `src/lib/client/fields/*`: form definitions used by the shared Add/Edit modal (`src/components/crud`).
- Other APIs: `/api/dashboard`, `/api/reports/[type]`, `/api/settings/[key]`, `/api/files` (document uploads, stored in Postgres), `/api/backup` (JSON export/restore), `/api/register`.

Business rules that run automatically:

- Units become **Occupied** or **Available** as active residents are added or removed. A completed Move-In or Move-Out request updates the resident directory.
- An invoice's amount is the sum of its line items. It becomes **Paid** once its completed payments cover the amount. Unpaid bills past their due date show as **Overdue**.
- A parking slot is **Occupied** while an active vehicle is assigned to it.
- A technician shows as **On Job** while they have open work orders.
- A financial report saves a snapshot of the invoiced, collected, expense, and refund totals for its period.

## 3D view and 360° tours

Find these under **Property Management** in the sidebar.

- **3D View** (`/dashboard/3d-view`): the building is drawn floor by floor, and each unit is coloured by status (Occupied, Available, Maintenance, Reserved). Drag to rotate 360°, scroll to zoom, right-drag to pan.
  - Markers above a unit show overdue or unpaid bills, open maintenance requests, and complaints.
  - Click a unit to see its residents, unpaid invoices, maintenance fees and utility bills (with the total due), open maintenance requests, complaints, and 360° photos. From there you can also create a maintenance request or an invoice.
  - Other controls: show one floor at a time, spread the floors apart, filter by status, and search by unit or resident.
- **3D Layout Editor** (`/dashboard/3d-view/editor`): design each floor on a grid (1 cell = 4 m). Drag a unit to move it, and drag its corner handle to resize it. Units you haven't placed yet are arranged automatically. You can also copy one floor's layout to all floors.
  - **Import a 3D model:** upload a `.glb` file exported from Blender, SketchUp, 3ds Max, etc. In the model, name each unit's object with its unit number (`A-101`). Those objects are coloured by status and can be clicked. Everything else in the model is shown as-is or see-through.
- **360° Tours** (`/dashboard/3d-view/tours`): upload equirectangular 360° photos (2:1 ratio) for a unit or a building. Photos linked to a unit also appear in that unit's 3D panel.

Uploads can be up to 50 MB. Model files and photos are stored in PostgreSQL.

## Permissions

| Role                | Can do                                              |
| ------------------- | --------------------------------------------------- |
| Super Admin / Admin | Everything, including users, roles, backup/restore  |
| Manager             | Create, edit, and delete operational records; edit settings |
| Staff               | Create and edit operational records (no deleting)   |

## Aqara Hub M3

Open **Settings → Aqara** (`/dashboard/aquara`) as an Admin or Super Admin with
Settings permission. Add the hub, then pair it with the current Matter code from
**Aqara Home → Hub M3 → Third-Party Matter Ecosystems**. The Sky Haven server
and the hub need to share a network that carries IPv6 and mDNS discovery.
Refresh Devices after changing which accessories or scenes Aqara Home shares.
Assign devices to their rooms before using them from the resident app.

`MATTER_STORAGE_PATH` points to the persistent fabric storage directory. Desktop
uses the app's user-data folder. A server defaults to `.local/matter` under its
working directory. Use a persistent writable volume for container installs and
give the server access to the hub's local network. Keep one Sky Haven process
per fabric storage directory.

The replacement migration removes the Modbus hubs, devices, and command history.
Pair Aqara hubs and assign their devices after applying the migration.

## Docker

For a new Ubuntu EC2 server with PostgreSQL on the same instance, follow
[the EC2 deployment guide](docs/EC2_DEPLOYMENT.md). It uses `.env.ec2`,
`Dockerfile.ec2`, `compose.ec2.yml`, and `sudo sh deploy/ec2/deploy.sh`.
The production stack includes a persistent database, automatic HTTPS, readiness
checks, migrations, reference-only seeding, and a database backup before updates.

Copy `.env.docker.example` to `.env.docker` and set its database password and
NextAuth secret. On Windows PowerShell, use
`Copy-Item .env.docker.example .env.docker`. The `fh_db_host` container must
be connected to `fh_sh_shared_network`. `Dockerfile` runs
`prisma migrate deploy` on start. Then run `docker compose up -d --build`.
Seed once with
`docker compose exec nextjs-app npx prisma db seed`.

## Desktop app (Electron)

Install and launch Sky Haven Admin on Windows x64. The app starts its bundled
PostgreSQL server on the PC, creates the database and reference data on first
launch, and reuses the same local data on subsequent launches. The first-launch
dialog points to the generated admin credentials in the app's user-data folder.

To use another PostgreSQL database, set `DATABASE_URL` in the app's user-data
`.env` or in a `.env` next to the installed `.exe`. App startup initializes a
missing or empty target when its credentials allow setup. Existing configured
databases keep their own migration workflow. See the
[Windows installer guide](Exe-Installation.md) for build and setup details.
