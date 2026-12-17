import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

import { defaultMeterSettings, meterSettings } from "@/lib/electricity-meter";

const KEYS = ["company-profile", "condo-info", "currency-tax", "notification-settings", "unit-status-colors", "electricity-meter"] as const;

type Ctx = { params: { key: string } };

const checkKey = (key: string) => {
  if (!KEYS.includes(key as (typeof KEYS)[number])) throw new HttpError(404, `Unknown setting "${key}"`);
};

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  await requireSession();
  checkKey(params.key);
  const setting = await prisma.setting.findUnique({ where: { key: params.key } });
  if (params.key === "electricity-meter") return NextResponse.json(meterSettings.parse(setting?.value ?? defaultMeterSettings));
  return NextResponse.json(setting?.value ?? {});
});

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession(MANAGER_ROLES);
  checkKey(params.key);
  const schema = params.key === "electricity-meter" ? meterSettings : z.record(z.unknown());
  const value = schema.parse(await req.json());
  const saved = await prisma.setting.upsert({
    where: { key: params.key },
    create: { key: params.key, value: value as any },
    update: { value: value as any },
  });
  await writeAccessLog(session.user.name ?? "Unknown", `Updated settings: ${params.key}`, clientIp(req));
  return NextResponse.json(saved.value);
});
