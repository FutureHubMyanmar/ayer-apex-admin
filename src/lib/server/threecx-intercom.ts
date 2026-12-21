type PilotConfig = {
  origin: string;
  clientId: string;
  clientSecret: string;
  receiverExtension: string;
  gateExtension: string;
};

export function loadConfig(): PilotConfig {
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
    cache: "no-store",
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

async function requestToken(config: PilotConfig) {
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
  const ttl = "expires_in" in response ? Number(response.expires_in) : 60;
  return {
    value: response.access_token,
    expires: Date.now() + (Number.isFinite(ttl) ? Math.min(ttl, 3600) - 10 : 50) * 1000,
  };
}

export async function getPilotCalls(config: PilotConfig, token: string) {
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
      return {status, direct: party.direct_control === true};
    });
}

let cached: { config: PilotConfig; token: ReturnType<typeof requestToken> } | undefined;

export async function getToken(config: PilotConfig) {
  const last = cached;
  if (last && last.config.origin === config.origin && last.config.clientId === config.clientId &&
      last.config.clientSecret === config.clientSecret) {
    const token = await last.token;
    if (token.expires > Date.now()) return token.value;
  }
  const entry = { config, token: requestToken(config) };
  cached = entry;
  try {
    return (await entry.token).value;
  } catch (error) {
    if (cached === entry) cached = undefined;
    throw error;
  }
}

export async function threeCxStatus() {
  const browser = process.env.INTERCOM_3CX_BROWSER_ENABLED === "1";
  const mobile = process.env.INTERCOM_3CX_RECEIVER_EXTENSION?.trim();
  const bridge = process.env.INTERCOM_3CX_BROWSER_EXTENSION?.trim();
  if (!process.env.INTERCOM_3CX_ORIGIN && !process.env.INTERCOM_3CX_CLIENT_ID && !process.env.INTERCOM_3CX_CLIENT_SECRET) {
    return { browser, state: "disabled" } as const;
  }
  let config: PilotConfig;
  try {
    config = loadConfig();
    if (bridge && (!/^\d{1,10}$/.test(bridge) || bridge === mobile || bridge === config.gateExtension)) {
      return { browser, state: "invalid" } as const;
    }
  } catch {
    return { browser, state: "invalid" } as const;
  }
  try {
    const token = await getToken(config);
    const monitor = async (receiverExtension: string) => {
      try {
        const calls = await getPilotCalls({...config, receiverExtension}, token);
        return calls.map(call => call.status).join(", ") || "Idle";
      } catch (error) {
        if (error instanceof Error && error.message.endsWith("HTTP 401.")) cached = undefined;
        return "Unavailable";
      }
    };
    const [phone, pc] = await Promise.all([monitor(config.receiverExtension), bridge ? monitor(bridge) : null]);
    return { browser, state: "monitoring", phone, pc } as const;
  } catch {
    return { browser, state: "unavailable" } as const;
  }
}

