import { setTimeout as delay } from "node:timers/promises";

import { getPilotCalls, getToken, loadConfig } from "../src/lib/server/threecx-intercom";

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--watch")) {
    throw new Error("Usage: node --env-file=.env --import tsx scripts/check-3cx-intercom.ts [--watch]");
  }
  const config = loadConfig();
  const token = await getToken(config);
  const watch = args[0] === "--watch";
  const deadline = Date.now() + 60_000;
  let previous;
  let sawGateCall = false;
  do {
    const calls = await getPilotCalls(config, token);
    const current = calls.map(({status,direct}) => status + " (direct control " + (direct ? "yes" : "not reported") + ")").sort().join(", ") || "No active call from the pilot gate.";
    if (current !== previous) {
      console.log(current);
      previous = current;
    }
    sawGateCall ||= calls.length > 0;
    if (!watch) return;
    if (sawGateCall && calls.length === 0) return;
    if (Date.now() + 1000 >= deadline) break;
    await delay(1000);
  } while (Date.now() < deadline);

  throw new Error(sawGateCall
    ? "The pilot call was seen but had not ended when the watch timed out."
    : "No call from the pilot gate was seen in 60 seconds.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "3CX pilot check failed.");
  process.exitCode = 1;
});
