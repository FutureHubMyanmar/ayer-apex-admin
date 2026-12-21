import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { intercomReceiver } from "@/lib/server/mobile-intercom";
import { sipEndpoint } from "@/lib/server/threecx-endpoint";
import { handle, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  // Next can derive req.url from forwarded headers. Only the TLS launcher opts in.
  if (process.env.INTERCOM_3CX_TLS_LISTENER !== "1" || new URL(req.url).protocol !== "https:") {
    throw new HttpError(403, "Use the HTTPS intercom server");
  }
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  if (unitId !== process.env.INTERCOM_PILOT_UNIT_ID?.trim()) {
    throw new HttpError(403, "Intercom is not enabled for this unit");
  }
  const receiver = await intercomReceiver();
  const endpoint = sipEndpoint(process.env.INTERCOM_3CX_RECEIVER_EXTENSION?.trim());
  if (!receiver || "error" in endpoint) {
    throw new HttpError(503, "Mobile 3CX receiver is not configured");
  }
  if (receiver.id !== resident.id || receiver.unitId !== unitId) {
    throw new HttpError(403, "Intercom is not enabled for this account");
  }
  const authId = process.env.INTERCOM_3CX_SIP_AUTH_ID?.trim();
  const password = process.env.INTERCOM_3CX_SIP_PASSWORD;
  if (!authId || !password?.trim()) {
    throw new HttpError(503, "Mobile 3CX credentials are not configured");
  }
  const { gate, additionalGates, extension, host, port, domain } = endpoint.settings;
  return Response.json({
    mode: "foreground",
    gateNumber: gate,
    allowedCallers: [gate, ...additionalGates],
    sip: { extension, authId, password, uri: `sip:${extension}@${domain}`, host, port, transport: "udp" },
    media: { audio: "sendrecv", video: "recvonly", videoCodec: "H264" },
  }, { headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
});
