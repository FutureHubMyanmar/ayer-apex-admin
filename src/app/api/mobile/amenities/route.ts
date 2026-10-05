import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

/** Facilities residents can book (Amenities page in the admin). */
export const GET = handle(async (req: Request) => {
  await requireResident(req);
  const amenities = await prisma.amenity.findMany({ where: { status: { not: "Closed" } }, orderBy: { title: "asc" } });
  return NextResponse.json(
    amenities.map((a) => ({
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
    }))
  );
});
