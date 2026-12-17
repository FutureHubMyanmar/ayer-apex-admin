import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const url = new URL(process.env.DATABASE_URL);
if (url.protocol !== "postgresql:" || !["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw Error("MAX Residence requires local PostgreSQL.");
}
url.pathname = "/max_residence";
process.env.DATABASE_URL = url.href;
function run(...args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function ensureMaxDatabase() {
  const target = new PrismaClient();
  try {
    await target.$connect();
  } catch (error) {
    if (error.errorCode !== "P1003") throw error;
    const adminUrl = new URL(url);
    adminUrl.pathname = "/postgres";
    const admin = new PrismaClient({ datasourceUrl: adminUrl.href });
    try {
      await admin.$executeRaw`CREATE DATABASE "max_residence"`;
    } finally {
      await admin.$disconnect();
    }
  } finally {
    await target.$disconnect();
  }
}

if (["seed", "seed-related"].includes(process.argv[2])) {
  if (process.argv[2] === "seed-related") await ensureMaxDatabase();
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  const db = new PrismaClient();
  const existingUsers = await db.user.count().finally(() => db.$disconnect());
  if (!existingUsers) {
    await mkdir(".local", { recursive: true });
    const login = ".local/max-residence-login.txt";
    try {
      await writeFile(login, "admin@max-residence.local\n" + randomBytes(18).toString("hex") + "\n",
        { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const [email, password] = (await readFile(login, "utf8")).trim().split(/\r?\n/);
    if (!email || !password) throw Error("Missing local MAX credentials");
    Object.assign(process.env, { SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password,
      SEED_REFERENCE_ONLY: "1", SEED_DESKTOP_PEOPLE_ONLY: "0", SEED_DESKTOP_TOWERS: "0", SEED_FORCE: "0" });
    run("node_modules/tsx/dist/cli.mjs", "prisma/seed.ts");
  }
  await import("../prisma/seed-max-residence.mjs");
  if (process.argv[2] === "seed-related") await import("../prisma/seed-max-related.mjs");
} else throw Error("Expected seed or seed-related");
