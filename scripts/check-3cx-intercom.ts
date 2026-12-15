import { setTimeout as delay } from "node:timers/promises";

type PilotConfig = {
  origin: string;
  clientId: string;
  clientSecret: string;
  receiverExtension: string;
  gateExtension: string;
};

function loadConfig(): PilotConfig {
  const origin = process.env.INTERCOM_3CX_ORIGIN?.trim();
  const clientId = process.env.INTERCOM_3CX_CLIENT_ID?.trim();
  const clientSecret = process.env.INTERCOM_3CX_CLIENT_SECRET;
  const receiverExtension = process.env.INTERCOM_3CX_RECEIVER_EXTENSION?.trim() ?? "";
  const gateExtension = process.env.INTERCOM_3CX_GATE_EXTENSION?.trim() ?? "";
  if (!origin || !clientId || !clientSecret) {
    throw new Error("Set INTERCOM_3CX_ORIGIN, INTERCOM_3CX_CLIENT_ID, and INTERCOM_3CX_CLIENT_SECRET.");
  }
  const url = URL.canParse(origin) ? new URL(origin) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Use the 3CX HTTPS origin with its trusted server certificate.");
  }
  if (!/^\d{1,10}$/.test(receiverExtension) || !/^\d{1,10}$/.test(gateExtension) ||
      receiverExtension === gateExtension) {
    throw new Error("Set distinct numeric INTERCOM_3CX_RECEIVER_EXTENSION and INTERCOM_3CX_GATE_EXTENSION values.");
  }
  return { origin: url.origin, clientId, clientSecret, receiverExtension, gateExtension };
}

async function requestJson(origin: string, path: string, operation: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(new URL(path, origin), {
    ...init,
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`${operation} returned HTTP ${response.status}.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${operation} did not return JSON.`);
  }
}

async function getToken(config: PilotConfig): Promise<string> {
  const response = await requestJson(config.origin, "/connect/token", "3CX token request", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
  });
  if (!response || typeof response !== "object" || !("access_token" in response) ||
      typeof response.access_token !== "string" || !response.access_token) {
    throw new Error("3CX did not issue an access token.");
  }
  return response.access_token;
}

async function getPilotCalls(config: PilotConfig, token: string): Promise<string[]> {
  const response = await requestJson(
    config.origin,
    `/callcontrol/${config.receiverExtension}/participants`,
    "3CX participant query",
    { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } },
  );
  if (!Array.isArray(response) || response.some((party) => !party || typeof party !== "object" ||
      typeof party.party_dn !== "string" || typeof party.status !== "string")) {
    throw new Error("3CX returned an unexpected participant list.");
  }
  return response
    .filter((party) => party.party_dn === config.gateExtension)
    .map((party) => {
      const status = /^[A-Za-z0-9 _-]{1,40}$/.test(party.status) ? party.status : "unknown";
      return `${status} (direct control ${party.direct_control === true ? "yes" : "not reported"})`;
    })
    .sort();
}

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
    const current = calls.join(", ") || "No active call from the pilot gate.";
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
