import { NextResponse } from "next/server";
import { writeAccessLog } from "@/lib/server/access-log";
import { hikPersonClient, hikPersonId, readHikPersonPhoto, runHikPersonAction } from "@/lib/server/hikcentral/person";
import { ADMIN_ROLES, clientIp, handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("settings", ADMIN_ROLES);
  const client = hikPersonClient();
  const personId = hikPersonId.parse(params.id);
  const photo = await readHikPersonPhoto(req);
  const result = await runHikPersonAction(() => client.updateFace(personId, photo), "face");
  await writeAccessLog(session.user.name ?? "Unknown", "Updated HikCentral Person face " + personId, clientIp(req));
  return NextResponse.json(result);
});
