const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const { execFile, execFileSync, spawn } = require("node:child_process");
const { promisify } = require("node:util");

const run = promisify(execFile);
const postgresOptions = { windowsHide: true, timeout: 40000 };

function getLocalPort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const { port } = listener.address();
      listener.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function startPostgres(pgCtl, args, logFile) {
  // Keep PostgreSQL's inherited handles off Node's subprocess pipes.
  const fd = fs.openSync(logFile, "a");
  try {
    const child = spawn(pgCtl, args, {
      windowsHide: true, stdio: ["ignore", fd, fd], signal: AbortSignal.timeout(130000),
    });
    return new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Local PostgreSQL failed to start. See ${logFile}`));
      });
    });
  } finally {
    fs.closeSync(fd);
  }
}

function createLocalDatabase({ resources, userData, log }) {
  const bin = path.join(resources, "postgres", "bin");
  const data = path.join(userData, "postgres-data");
  const passwordFile = path.join(userData, "postgres-password");
  const pgCtl = path.join(bin, "pg_ctl.exe");
  const pgLog = path.join(userData, "postgres.log");
  const pgControlLog = path.join(userData, "postgres-control.log");
  let running = false;

  return {
    async start() {
      if (!fs.existsSync(passwordFile)) {
        if (fs.existsSync(data)) throw new Error(`The local database password file is missing: ${passwordFile}`);
        fs.writeFileSync(passwordFile, `${crypto.randomBytes(32).toString("hex")}\n`, { flag: "wx" });
      }
      const password = fs.readFileSync(passwordFile, "utf8").trim();
      if (!fs.existsSync(data)) {
        const dataRoot = fs.realpathSync(userData);
        const staging = fs.mkdtempSync(path.join(dataRoot, "postgres-init-"));
        try {
          await run(path.join(bin, "initdb.exe"), [
            "-D", staging, "--username=skyhaven", "--pwfile", passwordFile,
            "--auth=scram-sha-256", "--encoding=UTF8", "--no-locale",
          ], { ...postgresOptions, timeout: 120000 });
          fs.renameSync(staging, data);
          log("Initialized local PostgreSQL data directory");
        } catch (error) {
          if (fs.existsSync(staging) && path.dirname(fs.realpathSync(staging)) === dataRoot) {
            fs.rmSync(staging, { recursive: true, force: true });
          }
          throw error;
        }
      }

      let command = "start";
      try {
        await run(pgCtl, ["status", "-D", data], postgresOptions);
        // An instance left by an earlier app process could still be shutting down.
        command = "restart";
      } catch (error) {
        if (error.code !== 3) throw error;
      }
      const port = await getLocalPort();
      await startPostgres(pgCtl, [
        command, "-w", "-t", "60", "-D", data, "-l", pgLog,
        "-o", `-h 127.0.0.1 -p ${port}`,
      ], pgControlLog);
      running = true;
      return `postgresql://skyhaven:${encodeURIComponent(password)}@127.0.0.1:${port}/skyhaven?schema=public`;
    },
    stop() {
      if (!running) return;
      running = false;
      try {
        execFileSync(pgCtl, ["stop", "-w", "-t", "60", "-m", "fast", "-D", data], {
          ...postgresOptions, timeout: 65000, stdio: "ignore",
        });
      } catch (error) {
        log("Local PostgreSQL shutdown:", error.code || error.message);
      }
    },
  };
}

async function hasApplicationTables(standalone, url) {
  const { PrismaClient } = require(path.join(standalone, "node_modules", "@prisma", "client"));
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    // Connect explicitly so Prisma preserves the missing-database error code.
    await prisma.$connect();
    const [result] = await prisma.$queryRaw`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'
          AND table_name <> '_prisma_migrations'
      ) AS "hasTables"
    `;
    return result.hasTables;
  } catch (error) {
    if (error.errorCode === "P1003" || error.code === "P1003") return null;
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

async function createDatabase(standalone, url) {
  const { PrismaClient } = require(path.join(standalone, "node_modules", "@prisma", "client"));
  const maintenanceUrl = new URL(url);
  const database = decodeURIComponent(maintenanceUrl.pathname.slice(1));
  maintenanceUrl.pathname = "/postgres";
  maintenanceUrl.searchParams.delete("schema");
  const prisma = new PrismaClient({ datasourceUrl: maintenanceUrl.href });
  try {
    // Database names are identifiers. Escape quotes before using them in PostgreSQL DDL.
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${database.replace(/"/g, '""')}"`);
  } catch (error) {
    if (error.meta?.code !== "42P04") throw error;
  } finally {
    await prisma.$disconnect();
  }
}

async function runDesktopSeed(standalone, env, log) {
  const seed = await run(process.execPath, [path.join(standalone, "seed-max-all.mjs"), "--desktop"], {
    cwd: standalone, windowsHide: true, timeout: 120000, env,
  });
  const output = seed.stdout.trim();
  if (output) log(output);
}

async function prepareDatabase({ config, localDatabase, resources, standalone, log }) {
  fs.mkdirSync(config.userData, { recursive: true });
  const configuredUrl = config.env.DATABASE_URL || process.env.DATABASE_URL;
  const url = configuredUrl || await localDatabase.start();
  config.env.DATABASE_URL = url;

  // An incomplete first run can resume even after migration has created tables.
  let filePrefix = "";
  if (configuredUrl) {
    const target = new URL(configuredUrl);
    const identity = [target.host, target.pathname, target.searchParams.get("schema") || "public"].join("/");
    filePrefix = `${crypto.createHash("sha256").update(identity).digest("hex").slice(0, 12)}-`;
  }
  const pendingFile = path.join(config.userData, `${filePrefix}database-setup.pending`);
  const hasTables = await hasApplicationTables(standalone, url);
  const needsSeed = fs.existsSync(pendingFile) || !hasTables;
  if (needsSeed && !fs.existsSync(pendingFile)) fs.writeFileSync(pendingFile, "");
  if (hasTables === null) await createDatabase(standalone, url);

  // Migrate app-managed databases on upgrades. Existing configured databases
  // continue to be managed by their own deployment workflow.
  if (configuredUrl && !needsSeed) {
    log("Using existing configured database");
    return;
  }

  const nodeEnv = {
    ...process.env,
    ...config.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    CHECKPOINT_DISABLE: "1",
    DATABASE_URL: url,
    PRISMA_SCHEMA_ENGINE_BINARY: path.join(resources, "schema-engine-windows.exe"),
  };
  const cli = path.join(resources, "node_modules", "prisma", "build", "index.js");
  const schema = path.join(resources, "prisma", "schema.prisma");
  const migration = await run(process.execPath, [cli, "migrate", "deploy", "--schema", schema], {
    cwd: resources, env: nodeEnv, windowsHide: true, timeout: 120000,
  });
  log(migration.stdout.trim());

  if (!needsSeed) {
    await runDesktopSeed(standalone, { ...nodeEnv, SEED_DESKTOP_PEOPLE_ONLY: "1" }, log);
    log("Using existing local database");
    return;
  }

  let credentialsFile;
  let email = nodeEnv.SEED_ADMIN_EMAIL || "admin@skyhaven.com";
  let password = nodeEnv.SEED_ADMIN_PASSWORD;
  if (!password) {
    credentialsFile = path.join(config.userData, `${filePrefix}initial-admin-credentials.json`);
    if (!fs.existsSync(credentialsFile)) {
      fs.writeFileSync(credentialsFile, JSON.stringify({ email, password: crypto.randomBytes(18).toString("base64url") }, null, 2) + "\n", { flag: "wx" });
    }
    ({ email, password } = JSON.parse(fs.readFileSync(credentialsFile, "utf8")));
  }

  await runDesktopSeed(standalone, {
    ...nodeEnv, SEED_DESKTOP_PEOPLE_ONLY: "0", SEED_REFERENCE_ONLY: "1", SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password,
  }, log);
  fs.unlinkSync(pendingFile);
  return credentialsFile;
}

module.exports = { createLocalDatabase, prepareDatabase };
