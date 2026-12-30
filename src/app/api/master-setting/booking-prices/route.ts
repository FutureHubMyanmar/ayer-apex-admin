import { registerCustomFields } from "@/lib/server/register-custom-fields";
import { assertPageAction } from "@/lib/server/page-action-access";
import { customFieldLabels } from "@/lib/custom-field-labels";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getFormatCtx } from "@/lib/server/crud";
import { bookingTypes, priceKey, readDefaultBookingPrice } from "@/lib/server/booking-bill";
import { writeAccessLog } from "@/lib/server/access-log";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireModuleSession("settings", MANAGER_ROLES);
  const fields = { id: true, code: true, bookingPrice: true, bookingCustomFields: true, updatedAt: true };
  const [facilities, amenities, ctx, settings] = await Promise.all([
    prisma.facility.findMany({ select: { ...fields, name: true } }),
    prisma.amenity.findMany({ select: { ...fields, title: true } }),
    getFormatCtx(),
    prisma.setting.findMany({ where: { key: { in: Object.keys(bookingTypes).map(priceKey) } } }),
  ]);
  const rows = [
    ...facilities.map(f => ({ ...f, source: "Facility" })),
    ...amenities.map(a => ({ ...a, name: a.title, source: "Amenity" })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const defaults = Object.entries(bookingTypes).map(([id, name]) => {
    const setting = settings.find(row => row.key === priceKey(id));
    const { price, customFields } = readDefaultBookingPrice(setting?.value);
    return { id, name, code: id, source: "Default", updatedAt: setting?.updatedAt ?? null,
      bookingCustomFields: customFields, bookingPrice: price === null ? null : String(price) };
  });
  return Response.json({ currency: ctx.symbol, rows: [...defaults, ...rows] });
});

const schema = z.object({
  id: z.string().min(1),
  customFields: customFieldLabels.optional(),
  source: z.enum(["Facility", "Amenity", "Default"]),
  updatedAt: z.string().datetime().nullable(),
  price: z.number().min(0).max(999999999999.99).multipleOf(0.01).nullable(),
});

export const PATCH = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", MANAGER_ROLES);
  assertPageAction(session, "booking-prices", "edit");
  const { id, source, price, updatedAt, customFields } = schema.parse(await req.json());
  const stale = new HttpError(409, "Record changed. Reload and try again.");
  await prisma.$transaction(async tx => {
    await registerCustomFields(tx, customFields, session);
    if (source === "Default") {
      if (!Object.hasOwn(bookingTypes, id)) throw new HttpError(400, "Unknown booking type");
      const key = priceKey(id);
      const existing = updatedAt && customFields === undefined ? await tx.setting.findUnique({ where: { key } }) : null;
      const labels = customFields ?? readDefaultBookingPrice(existing?.value).customFields;
      const value = labels.length ? { price, customFields: labels } : price;
      if (!updatedAt) {
        if (value === null) throw stale;
        await tx.setting.create({ data: { key, value } });
      } else {
        const where = { key, updatedAt: new Date(updatedAt) };
        const result = value === null ? await tx.setting.deleteMany({ where })
          : await tx.setting.updateMany({ where, data: { value } });
        if (!result.count) throw stale;
      }
    } else {
      if (!updatedAt) throw stale;
      const change = { where: { id, updatedAt: new Date(updatedAt) }, data: { bookingPrice: price, bookingCustomFields: customFields } };
      const result = source === "Facility"
        ? await tx.facility.updateMany(change)
        : await tx.amenity.updateMany(change);
      if (!result.count) throw stale;
    }
  });
  await writeAccessLog(session.user.name ?? "Unknown", `Set ${source} ${id} booking price to ${price ?? "unset"}`, clientIp(req));
  return Response.json({ ok: true });
});
