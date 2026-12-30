import { registerCustomFields } from "@/lib/server/register-custom-fields";
import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

import { defaultMeterSettings, meterSettings } from "@/lib/electricity-meter";
import { logoSettingKey, prepareCompanyLogo } from "@/lib/server/company-logo";
import { companyProfileSettings, logoUploadLimit } from "@/lib/branding";

const KEYS = ["company-profile", "condo-info", "currency-tax", "notification-settings", "unit-status-colors", "electricity-meter"] as const;

type Ctx = { params: Promise<{ key: string }> };

const checkKey = (key: string) => {
  if (!KEYS.includes(key as (typeof KEYS)[number])) throw new HttpError(404, `Unknown setting "${key}"`);
};

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, context: Ctx) => {
  const params = await context.params;
  await requireModuleSession("settings");
  checkKey(params.key);
  const setting = await prisma.setting.findUnique({ where: { key: params.key } });
  if (params.key === "electricity-meter") return NextResponse.json(meterSettings.parse(setting?.value ?? defaultMeterSettings));
  return NextResponse.json(setting?.value ?? {});
});

export const PUT = handle(async (req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireModuleSession("settings", MANAGER_ROLES);
  assertPageAction(session, params.key, "edit");
  checkKey(params.key);
  const schema = params.key === "electricity-meter" ? meterSettings
    : params.key === "company-profile" ? companyProfileSettings : z.record(z.unknown());
  const multipart = params.key === "company-profile" && req.headers.get("content-type")?.startsWith("multipart/form-data");
  let input: unknown;
  let image: Awaited<ReturnType<typeof prepareCompanyLogo>> | undefined;
  if (multipart) {
    if (Number(req.headers.get("content-length")) > logoUploadLimit + 64 * 1024) throw new HttpError(413, "Logo upload is too large.");
    const form = await req.formData();
    try { input = JSON.parse(String(form.get("profile"))); }
    catch { throw new HttpError(400, "Invalid company profile"); }
    image = await prepareCompanyLogo(form.get("logo"));
  } else {
    input = await req.json();
  }
  const value = schema.parse(input);
  const saved = await prisma.$transaction(async tx => {
    if (params.key === "electricity-meter") await registerCustomFields(tx, meterSettings.parse(value).customFields, session);
    if (image) {
      await tx.setting.upsert({where:{key:logoSettingKey},create:{key:logoSettingKey,value:image},update:{value:image}});
      Object.assign(value,{logoUrl:"/api/branding/logo?v=" + image.version});
    } else if (params.key === "company-profile" && "logoUrl" in value && value.logoUrl === "") {
      await tx.setting.deleteMany({where:{key:logoSettingKey}});
      delete value.logoUrl;
    } else if (params.key === "company-profile" && !Object.hasOwn(value, "logoUrl")) {
      const previous = await tx.setting.findUnique({where:{key:params.key}});
      const old = previous?.value;
      if (old && typeof old === "object" && !Array.isArray(old) && typeof old.logoUrl === "string") Object.assign(value,{logoUrl:old.logoUrl});
    }
    return tx.setting.upsert({
      where: { key: params.key },
      create: { key: params.key, value: value as any },
      update: { value: value as any },
    });
  },{isolationLevel:"Serializable"});
  await writeAccessLog(session.user.name ?? "Unknown", `Updated settings: ${params.key}`, clientIp(req));
  return NextResponse.json(saved.value);
});
