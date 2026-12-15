import { createHash, randomBytes } from "node:crypto";

type StationState = "idle" | "ring" | "onCall" | "unreachable";
type StationConfig = { origin: string; username: string; password: string };

const callStatusPath = "/ISAPI/VideoIntercom/callStatus?format=json";

function digestAuthorization(challenge: string, config: StationConfig) {
  const digest = /(?:^|,)\s*Digest\s+/i.exec(challenge);
  if (!digest) return;

  const fields = new Map<string, string>();
  const parameters = /(?:^|\s*,)\s*([\w-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^,\s]+))/gy;
  for (const [, key, quoted, token] of challenge.slice(digest.index + digest[0].length).matchAll(parameters)) {
    fields.set(key.toLowerCase(), quoted === undefined ? token : quoted.replace(/\\(.)/g, "$1"));
  }

  const realm = fields.get("realm");
  const nonce = fields.get("nonce");
  const qop = fields.get("qop");
  const algorithm = (fields.get("algorithm") ?? "MD5").toUpperCase();
  if (realm === undefined || !nonce || (algorithm !== "MD5" && algorithm !== "SHA-256")) return;
  if (qop !== undefined && !qop.split(",").some(value => value.trim() === "auth")) return;

  const hash = (value: string) => createHash(algorithm).update(value).digest("hex");
  const quote = (value: string) => `"${value.replace(/["\\]/g, "\\$&")}"`;
  const credentials = hash(`${config.username}:${realm}:${config.password}`);
  const request = hash(`GET:${callStatusPath}`);
  const cnonce = randomBytes(16).toString("hex");
  const nc = "00000001";
  const response = hash(qop === undefined
    ? `${credentials}:${nonce}:${request}`
    : `${credentials}:${nonce}:${nc}:${cnonce}:auth:${request}`);

  const header = [
    `username=${quote(config.username)}`, `realm=${quote(realm)}`, `nonce=${quote(nonce)}`,
    `uri=${quote(callStatusPath)}`, `algorithm=${algorithm}`, `response=${quote(response)}`,
  ];
  const opaque = fields.get("opaque");
  if (opaque !== undefined) header.push(`opaque=${quote(opaque)}`);
  if (qop !== undefined) header.push("qop=auth", `nc=${nc}`, `cnonce=${quote(cnonce)}`);
  return `Digest ${header.join(", ")}`;
}

export async function readIntercomStation(config: StationConfig, request: typeof fetch = fetch): Promise<StationState> {
  try {
    const origin = new URL(config.origin);
    if ((origin.protocol !== "http:" && origin.protocol !== "https:") || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) return "unreachable";

    const url = new URL(callStatusPath, origin);
    const options = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000) } as const;
    let response = await request(url, options);
    if (response.status === 401) {
      const challenge = response.headers.get("www-authenticate") ?? "";
      await response.body?.cancel();
      const authorization = digestAuthorization(challenge, config);
      if (!authorization) return "unreachable";
      response = await request(url, { ...options, headers: { Authorization: authorization } });
    }
    if (!response.ok) {
      await response.body?.cancel();
      return "unreachable";
    }

    const payload = await response.json();
    const state = payload?.CallStatus?.status;
    return state === "idle" || state === "ring" || state === "onCall" ? state : "unreachable";
  } catch {
    return "unreachable";
  }
}

let latest: { state: StationState; expiresAt: number } | undefined;
let inFlight: Promise<StationState> | undefined;

export async function getPilotIntercomStation(unitId: string) {
  if (unitId !== process.env.INTERCOM_PILOT_UNIT_ID?.trim()) return;

  const origin = process.env.INTERCOM_STATION_ORIGIN?.trim();
  const username = process.env.INTERCOM_STATION_USERNAME?.trim();
  const password = process.env.INTERCOM_STATION_PASSWORD;
  if (!origin || !username || !password) return;

  if (latest && latest.expiresAt > Date.now()) return latest.state;
  inFlight ??= readIntercomStation({ origin, username, password }).then(state => {
    latest = { state, expiresAt: Date.now() + (state === "unreachable" ? 15_000 : 1000) };
    return state;
  }).finally(() => { inFlight = undefined; });
  return inFlight;
}
