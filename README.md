# Sky Haven Admin

Condominium management system (Next.js 14 + Mantine + Prisma + PostgreSQL).

Every module is backed by PostgreSQL: property, residents, billing, maintenance,
parking, visitors, amenities, communication, staff, documents, reports, master
settings, settings, and user management. Each list page supports add, edit,
and delete.

## Requirements

- Node.js 20+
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
by `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`. If those variables
are unset, the seed defaults are `admin@skyhaven.com` / `password123`.
**Change the password after the first login** in User Management.

To also load a small demo building (6 units, 3 residents, invoices):

```bash
SEED_DEMO=1 npm run db:seed          # PowerShell: $env:SEED_DEMO=1; npm run db:seed
```

If the database is empty and no admin was seeded, the first account created at
`/register` becomes Super Admin. Later registrations are created as **Pending**,
and an admin must activate them in User Management → Users.

## Scripts

| Script               | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Development server                                  |
| `npm run build`      | Production build                                    |
| `npm run db:migrate` | Apply migrations (`prisma migrate deploy`)          |
| `npm run db:seed`    | Seed reference data (safe to run repeatedly)        |
| `npm run db:setup`   | Both of the above                                   |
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

## Docker

Copy `.env.docker.example` to `.env.docker` and set its database password and
NextAuth secret. On Windows PowerShell, use
`Copy-Item .env.docker.example .env.docker`. The `fh_db_host` container must
be connected to `fh_sh_shared_network`. `Dockerfile` runs
`prisma migrate deploy` on start. Then run `docker compose up -d --build`.
Seed once with
`docker compose exec nextjs-app npx prisma db seed`.

## Desktop app (Electron)

The desktop app also uses PostgreSQL. Before first launch:

1. Run `npm run db:setup` once against the database.
2. Create `%APPDATA%\Sky Haven Admin\.env` (or a `.env` next to the installed `.exe`):

   ```
   DATABASE_URL="postgresql://postgres:password@localhost:5432/skyhaven"
   ```

A session secret is generated and stored automatically on first run.
