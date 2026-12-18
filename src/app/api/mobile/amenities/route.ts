import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { mobilePage, mobilePageOptions } from "@/lib/server/mobile-pagination";

export const dynamic = "force-dynamic";

/** Facilities residents can book (Amenities page in the admin). */
export const GET = handle(async (req: Request) => {
  await requireResident(req);
  const page = mobilePageOptions(new URL(req.url).searchParams);
  const amenities = await prisma.amenity.findMany({
    where: { status: { not: "Closed" } }, orderBy: [{ title: "asc" }, { id: "asc" }],
  });
  const items = amenities.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      image: a.image && /^https?:\/\//.test(a.image) ? a.image : null,
      location: a.location,
      rules: a.rules,
      status: a.status,
      capacity: a.capacity,
      schedule: a.schedule,
      icon: a.icon,
    }));
  if (!page) return NextResponse.json(items);

  return NextResponse.json({
    ...mobilePage(items, page, item => item.id),
    summary: { open: items.filter(item => item.status.toLowerCase() === "open").length },
  });
});
