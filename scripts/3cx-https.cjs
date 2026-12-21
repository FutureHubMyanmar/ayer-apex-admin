// Keep the TLS opt-in local to this process and its Next dev worker.
const path = require("node:path");
const fs = require("node:fs");
const { X509Certificate } = require("node:crypto");
const port = process.argv[2] ?? "3001";
if (!["3001", "3002"].includes(port) || process.argv.length > 3) {
  throw new Error("Usage: npm run dev:3cx -- 3001 or 3002");
}
const host = process.env.INTERCOM_LAN_IP;
const dir = process.env.INTERCOM_TLS_DIR;
const cert = path.resolve(dir, "server.pem");
const key = path.resolve(dir, "server.key");
const ca = path.resolve(dir, "sky-haven-lan-ca.pem");
if (!host || !new X509Certificate(fs.readFileSync(cert)).checkIP(host)) {
  throw new Error("Check INTERCOM_LAN_IP and the LAN TLS certificate");
}
Object.assign(process.env, {
  PORT: port, NEXT_BUILD_DIR: `.next-dev/${port}`,
  NEXTAUTH_URL: `https://${host}:${port}`, INTERCOM_3CX_TLS_LISTENER: "1",
});
process.argv = [process.execPath, require.resolve("next/dist/bin/next"), "dev",
  "--port", port, "--hostname", host, "--experimental-https",
  "--experimental-https-key", key, "--experimental-https-cert", cert,
  "--experimental-https-ca", ca];
require("next/dist/bin/next");
