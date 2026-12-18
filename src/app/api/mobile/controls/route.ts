import { prisma } from "@/lib/prisma";
import { hasDirectCooling16, type MatterCoolingView } from "@/lib/aquara-contracts";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { handle } from "@/lib/server/session";
import { commandResponse, commandSchema, executeMatterCommand, exposedAquaraDevice } from "@/lib/server/aquara/matter-service";
import { mobilePage, mobilePageOptions } from "@/lib/server/mobile-pagination";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const unitId = requireUnit(await requireResident(request));
  const visible = { ...exposedAquaraDevice, condoUnitId: unitId, status: "Active" };
  const params = new URL(request.url).searchParams;
  const page = mobilePageOptions(params);
  const hubId = params.get("hubId");
  const where = {
    status: "Active", commissionedAt: { not: null },
    OR: [{ condoUnitId: unitId }, { devices: { some: visible } }],
    ...(hubId ? { id: hubId } : {}),
  };
  const orderBy = [{ name: "asc" }, { id: "asc" }] as const;
  const hubPage = page ? mobilePage(
    await prisma.aquaraHub.findMany({ where, orderBy: [...orderBy], select: { id: true } }),
    page,
    hub => hub.id,
  ) : null;
  const hubs = await prisma.aquaraHub.findMany({
    where: hubPage ? { ...where, id: { in: hubPage.items.map(hub => hub.id) } } : where,
    include: { devices: { where: visible, orderBy: { endpointId: "asc" } } }, orderBy: [...orderBy],
  });
  const controllers = hubs.map(hub => ({
    id: hub.id, code: hub.code, name: hub.name, model: hub.model, status: hub.status, condoUnitId: unitId,
    devices: [...(hub.condoUnitId === unitId ? [{
      id: `hub:${hub.id}`, hubId: hub.id, controllerId: hub.id, condoUnitId: unitId,
      name: hub.name, model: hub.model,
      icon: /\bG410\b/i.test(hub.model) ? "doorbell" : "power",
      deviceType: /\bG410\b/i.test(hub.model) ? "doorbell" : "hub",
      kind: "hub", controlType: "read-only",
      supportsOnOff: false, available: false, state: false, stateKnown: false,
      reportedState: null, cooling: null, cooling16Preset: null, status: hub.status,
    }] : []), ...hub.devices.map(({ cooling16SceneId, ...device }) => {
      const scene = device.icon === "scene";
      const controlType = scene ? "scene" : device.cooling ? "cooling" : device.supportsOnOff ? "on-off" : "read-only";
      const stateKnown = device.available && controlType === "on-off" && device.reportedState !== null;
      const presetScene = cooling16SceneId && device.cooling && hub.devices.find(target =>
        target.id === cooling16SceneId && target.icon === "scene" && target.supportsOnOff && target.available);
      const cooling16Preset = device.available && hasDirectCooling16(device.cooling as MatterCoolingView | null)
        ? { deviceId: device.id, cooling: { setpointCelsius: 16 } }
        : presetScene ? { deviceId: presetScene.id, on: true } : null;
      return {
        ...device, controllerId: device.hubId, kind: scene ? "scene" : "child-device", controlType,
        cooling16Preset,
        state: stateKnown && device.reportedState === true,
        stateKnown,
      };
    })],
  }));
  return Response.json(hubPage
    ? { ...hubPage, items: controllers, summary: {} }
    : { controllers });
});
export const POST = handle(async (request: Request) => {
  const resident = await requireResident(request);
  const unitId = requireUnit(resident);
  const input = commandSchema.parse(await request.json());
  return commandResponse(await executeMatterCommand(prisma, input, { residentId: resident.id, unitId }));
});
