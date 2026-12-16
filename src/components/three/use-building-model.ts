import { useMemo } from "react";
import type { SceneData } from "./types";
import type { SceneOptions } from "./building-scene";

export const RESIDENCE_MODEL = {
  id: "residence-architectural-plan",
  modelFileName: "max-residence-towers-plan.glb",
  modelUrl: "/condo/max-residence-towers-plan.glb",
  modelScale: 1,
};
const isResidenceModel = (fileName: string | null) => /^max-residence(?:-towers-(?:24f|register|plan))?\.glb$/i.test(fileName ?? "");

export function useBuildingModel(data: SceneData | undefined, mode: SceneOptions["mode"], siteModelId: string | null = null) {
  const siteModels = data?.buildings?.filter((b) => b.modelKind === "building" && b.modelUrl) ?? [];
  const hasResidenceModel = siteModels.some((b) => isResidenceModel(b.modelFileName));
  const siteModel = siteModelId === "individual" ? undefined
    : hasResidenceModel && (siteModelId === null || siteModelId === RESIDENCE_MODEL.id) ? RESIDENCE_MODEL
    : siteModels.find((b) => b.id === siteModelId) ?? siteModels.find((b) => b.modelUrl === data?.building.modelUrl);
  const sceneData = useMemo(() => {
    if (!data) return data;
    if (data.building.id === "all") return {
      ...data,
      building: { ...data.building, modelUrl: siteModel?.modelUrl ?? null, modelFileName: siteModel?.modelFileName ?? null, modelScale: siteModel?.modelScale ?? 1 },
    };
    if (data.building.modelKind === "building" && isResidenceModel(data.building.modelFileName)) return {
      ...data,
      building: { ...data.building, modelUrl: RESIDENCE_MODEL.modelUrl, modelFileName: RESIDENCE_MODEL.modelFileName, modelScale: RESIDENCE_MODEL.modelScale },
    };
    return data;
  }, [data, siteModel]);
  const residenceDusk = mode === "model" && sceneData?.building.modelUrl === RESIDENCE_MODEL.modelUrl;
  return { sceneData, residenceDusk, siteModels, siteModel, hasResidenceModel };
}
