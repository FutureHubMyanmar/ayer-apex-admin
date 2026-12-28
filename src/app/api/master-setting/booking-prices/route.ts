import { assertPageAction } from "@/lib/server/page-action-access";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getFormatCtx } from "@/lib/server/crud";
import { bookingTypes, priceKey } from "@/lib/server/booking-bill";
import { writeAccessLog } from "@/lib/server/access-log";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireSession(MANAGER_ROLES);
  const fields = { id: true, code: true, bookingPrice: true, updatedAt: true };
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
    return { id, name, code: id, source: "Default", updatedAt: setting?.updatedAt ?? null,
      bookingPrice: setting ? String(setting.value) : null };
  });
  return Response.json({ currency: ctx.symbol, rows: [...defaults, ...rows] });
});

const schema = z.object({
  id: z.string().min(1),
  source: z.enum(["Facility", "Amenity", "Default"]),
  updatedAt: z.string().datetime().nullable(),
  price: z.number().min(0).max(999999999999.99).multipleOf(0.01).nullable(),
});

export const PATCH = handle(async (req: Request) => {
  const session = await requireSession(MANAGER_ROLES);
  assertPageAction(session, "booking-prices", "edit");
  const { id, source, price, updatedAt } = schema.parse(await req.json());
  const stale = new HttpError(409, "Record changed. Reload and try again.");
  if (source === "Default") {
    if (!Object.hasOwn(bookingTypes, id)) throw new HttpError(400, "Unknown booking type");
    const key = priceKey(id);
    if (!updatedAt) {
      if (price === null) throw stale;
      await prisma.setting.create({ data: { key, value: price } });
    } else {
      const where = { key, updatedAt: new Date(updatedAt) };
      const result = price === null ? await prisma.setting.deleteMany({ where })
        : await prisma.setting.updateMany({ where, data: { value: price } });
      if (!result.count) throw stale;
    }
  } else {
    if (!updatedAt) throw stale;
    const change = { where: { id, updatedAt: new Date(updatedAt) }, data: { bookingPrice: price } };
    const result = source === "Facility"
      ? await prisma.facility.updateMany(change)
      : await prisma.amenity.updateMany(change);
    if (!result.count) throw stale;
  }
  await writeAccessLog(session.user.name ?? "Unknown", `Set ${source} ${id} booking price to ${price ?? "unset"}`, clientIp(req));
  return Response.json({ ok: true });
});
