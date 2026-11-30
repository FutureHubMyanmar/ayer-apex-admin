# Sky Haven Admin for Windows

1. Run `Sky Haven Admin Setup 0.1.0.exe` and open Sky Haven Admin.
2. On first launch, the app creates a local PostgreSQL database, default roles,
   lookup entries, and 400 units. Tower A and Tower B each have 20 floors and
   200 units. The demo data includes employees, attendance, shifts, residents,
   family members, and move requests. Use **Show credentials file** in the first-launch dialog
   to find the generated admin email and password.
3. Subsequent launches reuse the app's `postgres-data` folder and apply any
   pending migrations. If upgrading an earlier bundled Tower A and Tower B
   database, startup seeds the employee and resident directories that are still
   empty. The database runs while the app is open.

The installer installs the Microsoft Visual C++ x64 runtime if needed. Windows
may request administrator approval for that prerequisite. The app and database
run as the signed-in Windows user.

## Use a configured PostgreSQL database

Put a `.env` file in the app's user-data folder under `%APPDATA%` or beside the
installed app executable. For example:

```dotenv
DATABASE_URL="postgresql://user:password@host:5432/skyhaven?schema=public"
```

The PostgreSQL server must be reachable. When the target database or schema is
empty, startup applies migrations and seeds the initial admin and reference
data. Creating a missing database requires the PostgreSQL role to have
`CREATEDB`. You can set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` for a new
database. When the configured schema already contains tables, the app opens it
as-is. Use the database's existing deployment process to apply future migrations.

## Build the installer

Install the project's npm dependencies and a PostgreSQL 18 x64 Windows binary
distribution on the build machine. By default the build reads it from
`%ProgramFiles%\PostgreSQL\18`. Set `DESKTOP_POSTGRES_HOME` to override that
directory. When using a binary ZIP without the Visual C++ installer, also set
`DESKTOP_VC_REDIST` to the path of the x64 Visual C++ redistributable executable.

```powershell
npm.cmd run dist
```

The installer is written to `dist-electron`.
