import { z } from "zod";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { clientIp, handle, HttpError } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { pilotDoorUnit } from "@/lib/server/hikcentral/door-unit";
import { createHikCentralOpenApiClient, hikCentralEnvironment } from "@/lib/server/hikcentral/openapi";

const command = z.object({ action: z.enum(["open", "close"]) }).strict();
const result = z.object({ doorIndexCode: z.string(), controlResultCode: z.union([z.literal(0), z.literal("0")]) });
// Single-process, single-door pilot. Never queue or retry a physical command.
let busy = false;
let nextAllowed = 0;

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unit = requireUnit(resident);
  const doorUnit = pilotDoorUnit();
  if (!doorUnit) {
    throw new HttpError(503, "Door control unavailable");
  }
  if (unit !== doorUnit) {
    throw new HttpError(403, "Outside pilot");
  }
  const door = process.env.HIKCENTRAL_PILOT_DOOR_INDEX_CODE?.trim();
  const url = new URL(req.url);
  // Allow cleartext only for an explicitly configured HTTP pilot on port 3000.
  const origin = process.env.NEXTAUTH_URL;
  const localHttp = url.protocol === "http:" && origin && URL.canParse(origin) &&
    new URL(origin).protocol === "http:" && new URL(origin).port === "3000";
  if (url.port !== "3000" || (process.env.PORT && process.env.PORT !== "3000") ||
      (url.protocol !== "https:" && !localHttp)) {
    throw new HttpError(503, "Use the door server on port 3000", { code: "DOOR_ORIGIN_REQUIRED" });
  }
  if (process.env.HIKCENTRAL_PILOT_DOOR_ENABLED !== "true" || !door || !/^[\w.-]{1,64}$/.test(door)) {
    throw new HttpError(503, "Door control unavailable");
  }
  const input = command.safeParse(await req.json().catch(() => null));
  if (!input.success) throw new HttpError(400, "Expected open or close");
  if (busy || Date.now() < nextAllowed) throw new HttpError(429, "Wait before another door command");
  busy = true;
  const { action } = input.data;
  const audit = (state: string) => writeAccessLog(resident.name, `Door ${door} ${action} by ${resident.id}`, clientIp(req), state);
  try {
    await audit("Requested");
    const api = createHikCentralOpenApiClient(hikCentralEnvironment());
    const data = await api.post("/artemis/api/acs/v1/door/doControl", {
      doorIndexCodes: [door], controlType: action === "open" ? 2 : 1,
    });
    const rows = Array.isArray(data) ? data.flat(1) : [];
    const row = result.safeParse(rows[0]);
    if (rows.length !== 1 || !row.success || row.data.doorIndexCode !== door) {
      throw new Error("Unconfirmed door command");
    }
    await audit("Success");
    return Response.json({ action, accepted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Keep credentials, request bodies and resident data out of server logs.
    const reason = error instanceof Error && /^(The HikCentral HTTPS certificate|HikCentral (rejected|returned)|Could not reach HikCentral|Unconfirmed door command)/.test(error.message)
      ? error.message : "Unexpected door control failure";
    console.warn("[access-control]", reason);
    await audit("Failed");
    throw new HttpError(502, "Door command unconfirmed. Check the door before retrying.");
  } finally {
    nextAllowed = Date.now() + 5000;
    busy = false;
  }
});
