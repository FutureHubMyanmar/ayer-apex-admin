import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const cwd = fileURLToPath(new URL("../deploy/asterisk-pilot/", import.meta.url));
process.chdir(cwd);
if (existsSync(".env")) process.loadEnvFile(".env");
const keys = ["SIP_LAN_IP", "SIP_3CX_EXTENSION", "SIP_3CX_GATE_EXTENSION",
  "SIP_3CX_AUTH_ID", "SIP_3CX_REGISTRAR", "SIP_3CX_PEER_IP"];
const missing = keys.filter(key => !process.env[key]?.trim());
const files = [".env.3cx-password", ".env.browser-password", ".env.receiver-password", ".env.gate-password"];
const absent = files.filter(file => !existsSync(file));
if (missing.length || absent.length) {
  console.error("Missing under deploy/asterisk-pilot:", [...missing, ...absent].join(", "));
  process.exit(1);
}
if (!existsSync("web/node_modules/sip.js/lib/index.js")) {
  console.error("Run npm ci --prefix deploy/asterisk-pilot/web first.");
  process.exit(1);
}

// Inspect the running bridge without recreating it or changing any existing SIP routes.
const command = ["compose", "-f", "compose.yaml", "exec", "-T", "--user", "asterisk", "pbx",
  "asterisk", "-C", "/run/asterisk/asterisk.conf", "-rx", "pjsip show registrations"];
let ready = false;
for (let attempt = 0; attempt < 12; attempt++) {
  let output;
  try {
    output = execFileSync("docker", command, {encoding:"utf8", timeout:10000, stdio:["ignore","pipe","pipe"]});
  } catch {
    console.error("Cannot query Asterisk. Check Docker Desktop and the running pilot PBX.");
    process.exit(1);
  }
  const row = output.split(/\r?\n/).find(line => /^\s*sky-haven-3cx-registration\//.test(line));
  if (!row) {
    console.error("The running PBX lacks the 3CX registration. Start it with the WebRTC and 3CX overlays.");
    process.exit(1);
  }
  if (/\bRegistered\b/i.test(row)) {
    ready = true;
    break;
  }
  if (!attempt) console.log("Waiting for 3CX SIP registration…");
  await delay(3000);
}
if (!ready) {
  console.error("3CX SIP registration not confirmed. Check the dedicated bridge extension, credentials and peer.");
  process.exit(1);
}
console.log("3CX SIP registered. Open the receiver on this PC and connect with the browser password.");
await import("../deploy/asterisk-pilot/web/serve.mjs");
