import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { intercomReceiver } from "@/lib/server/mobile-intercom";
import { sipEndpoint } from "@/lib/server/threecx-endpoint";
import { handle, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Return routing metadata only. The pilot phone is provisioned separately.
export const GET = handle(async (req: Request) => {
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
  const { gate, additionalGates, extension, host, port, domain } = endpoint.settings;
  return Response.json({
    mode: "foreground",
    gateNumber: gate,
    allowedCallers: [gate, ...additionalGates],
    sip: { extension, uri: `sip:${extension}@${domain}`, host, port, transport: "udp" },
    media: { audio: "sendrecv", video: "recvonly", videoCodec: "H264" },
  }, { headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
});
