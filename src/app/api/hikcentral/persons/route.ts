import { NextResponse } from "next/server";
import { writeAccessLog } from "@/lib/server/access-log";
import { hikPersonClient, hikPersonCode, hikPersonCreate, runHikPersonAction } from "@/lib/server/hikcentral/person";
import { ADMIN_ROLES, clientIp, handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  await requireModuleSession("settings", ADMIN_ROLES);
  const client = hikPersonClient();
  const code = hikPersonCode.parse(new URL(req.url).searchParams.get("code"));
  const person = await runHikPersonAction(() => client.findByCode(code), "lookup");
  return NextResponse.json(person, { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", ADMIN_ROLES);
  const client = hikPersonClient();
  const fields = hikPersonCreate.parse(await req.json());
  const person = await runHikPersonAction(() => client.create(fields), "create");
  await writeAccessLog(session.user.name ?? "Unknown", "Created HikCentral Person " + fields.personCode, clientIp(req));
  return NextResponse.json(person, { status: 201 });
});
