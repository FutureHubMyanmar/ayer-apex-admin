import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const MAX_DEMO_ADMIN = "admin@ayerapex.com";

export function maxDemoAdminOnly() {
  const port = process.env.PORT;
  if (process.env.NODE_ENV !== "development" || process.env.MAX_DEMO_AUTO_LOGIN !== "1" ||
      (port !== "3000" && port !== "3001") || process.env.NEXTAUTH_URL !== `http://127.0.0.1:${port}`) return false;
  const db = new URL(process.env.DATABASE_URL!);
  return ["localhost", "127.0.0.1"].includes(db.hostname) && db.pathname === "/max_residence_demo_full";
}

export function allowMaxDemoLogin(host: unknown, address: unknown) {
  const port = process.env.PORT;
  if (host !== `localhost:${port}` && host !== `127.0.0.1:${port}`) return false;
  if (typeof address !== "string" || !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address)) return false;
  return maxDemoAdminOnly();
}

export async function readMaxDemoLogin() {
  const configured = process.env.MAX_DEMO_ADMIN_PASSWORD;
  if (configured) return { email: MAX_DEMO_ADMIN, password: configured };
  const path = join(process.cwd(), ".local", "max_residence_demo_full-login.txt");
  const text = await readFile(path, "utf8").catch(() => "");
  const [email, password] = text.trim().split(/\r?\n/);
  return email === MAX_DEMO_ADMIN && password ? { email, password } : null;
}
