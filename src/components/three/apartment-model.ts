import { Box3, MathUtils, Vector3, type PerspectiveCamera } from "three";

export const STANDARD_APARTMENT_MODEL_URL = "/condo/unit07_apartment_room_access_clean.glb";

type ModelRoomFootprint = readonly [left: number, back: number, right: number, front: number];

// Fractions of the rendered Unit 07 model's X/Z bounds. The GLB node scales its mesh.
// The generated model has no separately identifiable bathroom matching the reference plan.
const standardRoomFootprints = new Map<string, ModelRoomFootprint>([
  ["living", [0.08, 0.51, 0.96, 0.95]],
  ["bedroom-1", [0.05, 0.03, 0.71, 0.35]],
  ["bedroom-2", [0.73, 0.04, 0.96, 0.37]],
]);

export function apartmentRoomFootprint(modelUrl: string, roomId: string) {
  return modelUrl === STANDARD_APARTMENT_MODEL_URL ? standardRoomFootprints.get(roomId) : undefined;
}

export function apartmentPreviewModel(modelUrl: string | null | undefined, failedUrl: string | null) {
  return modelUrl && modelUrl !== failedUrl ? modelUrl : null;
}

export function apartmentRoomBounds(model: Box3, [left, back, right, front]: ModelRoomFootprint) {
  const { min, max } = model;
  return new Box3(
    new Vector3(MathUtils.lerp(min.x, max.x, left), min.y, MathUtils.lerp(min.z, max.z, back)),
    new Vector3(MathUtils.lerp(min.x, max.x, right), max.y, MathUtils.lerp(min.z, max.z, front)),
  );
}

export function apartmentCameraFrame(camera: PerspectiveCamera, overview: Box3, room?: Box3 | null) {
  const bounds = room ?? overview;
  const { min, max } = bounds;
  const target = bounds.getCenter(new Vector3());
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const back = camera.getWorldDirection(new Vector3()).negate();
  const vertical = Math.tan(MathUtils.degToRad(camera.getEffectiveFOV() / 2));
  const horizontal = vertical * camera.aspect;
  const corner = new Vector3();
  let distance = 0;
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        corner.set(x, y, z).sub(target);
        const frame = Math.max(Math.abs(corner.dot(right)) / horizontal, Math.abs(corner.dot(up)) / vertical);
        distance = Math.max(distance, corner.dot(back) + Math.max(1.12 * frame, camera.near));
      }
    }
  }
  return { position: back.multiplyScalar(distance).add(target), target };
}

export function standardApartmentModel(floorLevel?: number | null) {
  return typeof floorLevel === "number" && Number.isInteger(floorLevel) && floorLevel >= 4 && floorLevel <= 22
    ? STANDARD_APARTMENT_MODEL_URL
    : null;
}

export function unitDetailModelUrl(assignedUrl?: string | null, floorLevel?: number | null, buildingModelUrl?: string | null) {
  return assignedUrl ?? standardApartmentModel(floorLevel) ?? buildingModelUrl ?? null;
}
