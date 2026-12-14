import { hikPersonClient, hikPersonId, runHikPersonAction } from "@/lib/server/hikcentral/person";
import { hikQrResponse } from "@/lib/server/hikcentral/qr-image";
import { ADMIN_ROLES, handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: { params: { id: string } }) => {
  await requireSession(ADMIN_ROLES);
  const client = hikPersonClient();
  const personId = hikPersonId.parse(params.id);
  const qr = await runHikPersonAction(() => client.getStaticQr(personId), "qr");
  return hikQrResponse(qr.image, qr.contentType);
});
