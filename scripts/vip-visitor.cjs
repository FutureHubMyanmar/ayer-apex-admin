const { execFileSync } = require("node:child_process");
const { readdir } = require("node:fs/promises");
const path = require("node:path");

// Task Scheduler starts in System32. Resolve the same .env and paths as the web app.
process.chdir(path.resolve(__dirname, ".."));
process.loadEnvFile(".env");
const { require: load } = require("tsx/cjs/api");
const { configuredSources, createVisitorScanner } = load("../src/lib/server/visitor-image-watcher.ts", __filename);
const { prisma } = load("../src/lib/prisma.ts", __filename);

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--watch") {
    const sources = configuredSources();
    if (!sources.length) throw new Error("No VIP image folders configured in .env");
    await prisma.$connect();
    const scan = createVisitorScanner(sources);
    console.log("[VIP] Watching configured image folders every two seconds.");
    for (;;) {
      await scan();
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  const schedule = args[0] === "--schedule";
  if (schedule) args.shift();
  const check = args[0] === "--check";
  if (check) args.shift();
  if (args.length) throw new Error("Usage: npm run vip:scan or vip:schedule [-- --check]");

  const sources = configuredSources();
  if (!sources.length) throw new Error("No VIP image folders configured in .env");
  if (check || schedule) {
    for (const { folder, kind } of sources) {
      await readdir(folder);
      console.log(`[VIP] Readable: ${kind} (${folder})`);
    }
    if (!schedule) return;
    if (process.platform !== "win32") throw new Error("Scheduling requires Windows.");
    const task = "Sky Haven VIP Visitor Scan";
    const action = `"${process.execPath}" "${__filename}"`;
    if (check) {
      console.log(`[VIP] Preview only: ${task} every minute while signed in. Action: ${action}`);
      return;
    }
    execFileSync("schtasks.exe", [
      "/Create", "/TN", task, "/SC", "MINUTE", "/MO", "1", "/IT", "/TR", action,
    ], { stdio: "inherit" });
    return;
  }

  const result = await createVisitorScanner(sources)();
  if (result?.failures) throw new Error(`VIP scan reported ${result.failures} errors`);
  console.log("[VIP] Scan completed.");
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
