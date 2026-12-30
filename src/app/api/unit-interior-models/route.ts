import { assertPageAction } from "@/lib/server/page-action-access";
import { d } from "@/lib/server/format";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAccessLog } from "@/lib/server/access-log";
import { assertCan, getResource } from "@/lib/server/crud";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { isApartmentGlb } from "@/lib/server/unit-interior-glb";

export const dynamic = "force-dynamic";
const MAX_BYTES = 200 * 1024 * 1024;
const fileFields = { id: true, name: true, size: true, createdAt: true } as const;
const assignment = z.object({
  buildingId: z.string().min(1),
  unitIds: z.array(z.string().min(1)).min(1),
  modelFileId: z.string().min(1).nullable(),
});

export const GET = handle(async (req: Request) => {
  const session = await requireModuleSession("property");
  assertCan(getResource("units"), session, "read");
  const buildingId = new URL(req.url).searchParams.get("buildingId");
  if (!buildingId) throw new HttpError(400, "Select a building");

  const [building, models] = await Promise.all([
    prisma.building.findUnique({
      where: { id: buildingId },
      select: {
        name: true,
        modelKind: true,
        modelFile: { select: { name: true } },
        floors: { orderBy: { level: "asc" }, select: { id: true, name: true, level: true } },
        units: {
          orderBy: { unitNumber: "asc" },
          select: {
            id: true, createdAt: true, unitNumber: true, floorId: true, interiorModelFileId: true,
            unitType: { select: { name: true, isOffice: true } },
          },
        },
      },
    }),
    prisma.storedFile.findMany({
      where: { isUnitInteriorModel: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: fileFields,
    }),
  ]);
  if (!building) throw new HttpError(404, "Building not found");
  return NextResponse.json({
    buildingName: building.name,
    buildingModelName: building.modelKind === "unit" ? building.modelFile?.name ?? null : null,
    floors: building.floors,
    units: building.units.map(({ createdAt, ...unit }) => ({ ...unit, createdDate: d(createdAt) })),
    models,
  });
});

export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("property");
  assertPageAction(session, "unit-models", "create");
  assertCan(getResource("units"), session, "write");

  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".glb")) {
    throw new HttpError(400, "Choose a .glb file.");
  }
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 200 MB.");
  const data = Buffer.from(await file.arrayBuffer());
  if (!isApartmentGlb(data)) throw new HttpError(400, "Export a valid GLB 2.0 file with its textures and buffers embedded.");

  const model = await prisma.storedFile.create({
    data: {
      name: file.name,
      size: file.size,
      mimeType: "model/gltf-binary",
      isUnitInteriorModel: true,
      data,
    },
    select: fileFields,
  });
  await writeAccessLog(session.user.name ?? "Unknown", "Uploaded an apartment GLB", clientIp(req));
  return NextResponse.json(model, { status: 201 });
});

export const PATCH = handle(async (req: Request) => {
  const session = await requireModuleSession("property");
  assertPageAction(session, "unit-models", "edit");
  assertCan(getResource("units"), session, "write");
  const { buildingId, unitIds, modelFileId } = assignment.parse(await req.json());
  const ids = [...new Set(unitIds)];

  const count = await prisma.$transaction(async (tx) => {
    if (modelFileId && !await tx.storedFile.findFirst({
      where: { id: modelFileId, isUnitInteriorModel: true },
      select: { id: true },
    })) throw new HttpError(404, "Apartment GLB not found.");

    const updated = await tx.unit.updateMany({
      where: { id: { in: ids }, buildingId },
      data: { interiorModelFileId: modelFileId },
    });
    if (updated.count !== ids.length) throw new HttpError(409, "Some selected units are no longer in this building.");
    return updated.count;
  });
  const action = modelFileId ? "Assigned an apartment GLB" : "Restored the default apartment model";
  await writeAccessLog(session.user.name ?? "Unknown", `${action} for ${count} unit(s)`, clientIp(req));
  return NextResponse.json({ count });
});
