import { createHash, createHmac, randomUUID } from "node:crypto";
import { z } from "zod";

const json = "application/json";

const configSchema = z.object({
  origin: z.string().trim().min(1).max(2048),
  appKey: z.string().regex(/^[\x21-\x7e]+$/).max(256),
  appSecret: z.string().min(1).max(1024),
  userId: z.string().trim().min(1).max(32).regex(/^[\x20-\x7e]+$/).regex(/^[^'/\\:*?"<>|]+$/),
});
export type HikCentralConfig = z.input<typeof configSchema>;

export class HikCentralApiError extends Error {
  constructor(public readonly code: string) {
    super(`HikCentral rejected the request (code ${code})`);
  }
}

export function hikCentralEnvironment(): HikCentralConfig {
  return {
    origin: process.env.INTEGRATION_HIKCENTRAL_ORIGIN ?? "",
    appKey: process.env.INTEGRATION_HIKCENTRAL_APP_KEY ?? "",
    appSecret: process.env.INTEGRATION_HIKCENTRAL_APP_SECRET ?? "",
    userId: process.env.INTEGRATION_HIKCENTRAL_USER_ID ?? "",
  };
}

const responseSchema = z.object({
  code: z.string().regex(/^(?:[0-9]{1,16}|0x[0-9a-f]{1,16})$/i),
  data: z.unknown().optional(),
});

export function createHikCentralOpenApiClient(input: HikCentralConfig, request: typeof fetch = fetch) {
  const config = configSchema.safeParse(input);
  if (!config.success) {
    const fields = [...new Set(config.error.issues.map(issue => issue.path.join(".")))].join(", ");
    throw new Error(`Missing or invalid HikCentral settings (${fields})`);
  }

  const { origin, appKey, appSecret, userId } = config.data;
  const url = URL.canParse(origin) ? new URL(origin) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.href.includes("?") || url.href.includes("#") ||
      !["/", "/artemis", "/artemis/"].includes(url.pathname)) {
    throw new Error("Use the HikCentral HTTPS origin or its /artemis URL");
  }
  const serverOrigin = url.origin;

  return { serverOrigin, post };

  async function post(path: string, payload: Record<string, unknown>) {
    if (!/^\/artemis\/api\/[A-Za-z0-9_/-]+$/.test(path)) throw new Error("Invalid HikCentral API path");
    const body = JSON.stringify(payload);
    const bodyDigest = createHash("md5").update(body).digest("base64");
    const now = new Date();
    const date = now.toUTCString();
    const signedHeaders: [string, string][] = [
      ["userid", userId],
      ["x-ca-key", appKey],
      ["x-ca-nonce", randomUUID()],
      ["x-ca-timestamp", String(now.getTime())],
    ];
    const signatureInput = ["POST", json, bodyDigest, json, date,
      ...signedHeaders.map(([name, value]) => `${name}:${value}`), path].join("\n");
    const headers = new Headers(signedHeaders);
    headers.set("accept", json);
    headers.set("content-md5", bodyDigest);
    headers.set("content-type", json);
    headers.set("date", date);
    headers.set("x-ca-signature-headers", signedHeaders.map(([name]) => name).join(","));
    headers.set("x-ca-signature", createHmac("sha256", appSecret).update(signatureInput).digest("base64"));

    let response: Response;
    try {
      response = await request(new URL(path, serverOrigin), {
        method: "POST", headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const cause = error instanceof Error ? error.cause : null;
      const code = cause && typeof cause === "object" && "code" in cause ? cause.code : null;
      switch (code) {
        case "ERR_TLS_CERT_ALTNAME_INVALID":
          throw new Error("The HikCentral HTTPS certificate does not cover the configured hostname or IP address");
        case "DEPTH_ZERO_SELF_SIGNED_CERT":
        case "SELF_SIGNED_CERT_IN_CHAIN":
        case "UNABLE_TO_GET_ISSUER_CERT_LOCALLY":
        case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
          throw new Error("The HikCentral HTTPS certificate is not trusted. Configure its CA and make sure the certificate covers the configured hostname or IP address");
        case "CERT_HAS_EXPIRED":
          throw new Error("The HikCentral HTTPS certificate has expired");
        default:
          throw new Error("Could not reach HikCentral. Check the HTTPS address, certificate and network access");
      }
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error(`HikCentral returned HTTP ${response.status}`);
    }

    const envelope = responseSchema.safeParse(await response.json().catch(() => null));
    if (!envelope.success) throw new Error("HikCentral returned an unexpected OpenAPI response");
    if (envelope.data.code !== "0") throw new HikCentralApiError(envelope.data.code);
    return envelope.data.data;
  }
}
