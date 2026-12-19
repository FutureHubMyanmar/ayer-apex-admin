import { prisma } from "@/lib/prisma";
import { hasDirectCooling16, mobileControlLayout, mobileControlType, mobileDeviceName, type MatterCoolingView } from "@/lib/aquara-contracts";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { handle } from "@/lib/server/session";
import { commandResponse, commandSchema, executeMatterCommand, exposedAquaraDevice } from "@/lib/server/aquara/matter-service";
import { mobilePage, mobilePageOptions } from "@/lib/server/mobile-pagination";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const unitId = requireUnit(await requireResident(request));
  const visible = { ...exposedAquaraDevice, condoUnitId: unitId, status: "Active", available: true, showOnMobile: true };
  const params = new URL(request.url).searchParams;
  const page = mobilePageOptions(params);
  const hubId = params.get("hubId");
  const hubs = await prisma.aquaraHub.findMany({
    where: {
      status: "Active", commissionedAt: { not: null }, nodeId: { not: null },
      devices: { some: visible },
      ...(hubId ? { id: hubId } : {}),
    },
    include: { devices: { where: visible, orderBy: { endpointId: "asc" } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const controllers = hubs.map(hub => ({
    id: hub.id, code: hub.code, name: hub.name, model: hub.model, status: hub.status, condoUnitId: unitId,
    devices: hub.devices.flatMap(({ cooling16SceneId, sourceName, showOnMobile: _visibility, ...device }) => {
      const controlType = mobileControlType(device);
      if (!controlType) return [];
      const scene = controlType === "scene";
      const stateKnown = device.available && controlType === "on-off" && device.reportedState !== null;
      const presetScene = cooling16SceneId && device.cooling && hub.devices.find(target =>
        target.id === cooling16SceneId && target.icon === "scene" && target.supportsOnOff && target.available);
      const cooling16Preset = device.available && hasDirectCooling16(device.cooling as MatterCoolingView | null)
        ? { deviceId: device.id, cooling: { setpointCelsius: 16 } }
        : presetScene ? { deviceId: presetScene.id, on: true } : null;
      return {
        ...device, name: mobileDeviceName(device.name, sourceName), controllerId: device.hubId, kind: scene ? "scene" : "child-device", controlType,
        cooling16Preset,
        state: stateKnown && device.reportedState === true,
        stateKnown,
      };
    }),
  })).filter(hub => hub.devices.length > 0)
    .map(hub => ({ ...hub, ...mobileControlLayout(hub.devices) }));
  return Response.json(page
    ? { ...mobilePage(controllers, page, hub => hub.id), summary: {} }
    : { controllers }, { headers: { "Cache-Control": "private, no-store" } });
});
export const POST = handle(async (request: Request) => {
  const resident = await requireResident(request);
  const unitId = requireUnit(resident);
  const input = commandSchema.parse(await request.json());
  return commandResponse(await executeMatterCommand(prisma, input, { residentId: resident.id, unitId }));
});
