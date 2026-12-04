import { NextResponse } from "next/server";
import { buildingOrder } from "@/app/api/buildings/site-towers";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Public contract: expose only the first configured whole-building model, in the
// same order as the admin's combined site view. No building or resident data is returned.
export const GET = handle(async (request: Request) => {
  const building = await prisma.building.findFirst({
    where: { modelKind: "building", modelFileId: { not: null } },
    orderBy: buildingOrder,
    select: { modelFile: { select: { id: true, name: true } } },
  });
  const model = building?.modelFile;
  const version = new URL(request.url).searchParams.get("version");

  if (version === null) {
    return NextResponse.json({
      modelUrl: model ? `/api/public/showcase-model?version=${encodeURIComponent(model.id)}` : null,
      credit: model?.name === "low_rise_modern_condo_2.glb",
    }, { headers: { "Cache-Control": "no-store" } });
  }

  if (!model || version !== model.id) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const file = await prisma.storedFile.findUnique({
    where: { id: model.id },
    select: { data: true },
  });
  const data = file?.data;
  if (!data || data.length < 12 || Buffer.from(data.subarray(0, 4)).toString("ascii") !== "glTF") {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "model/gltf-binary",
      "Content-Length": String(data.length),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
