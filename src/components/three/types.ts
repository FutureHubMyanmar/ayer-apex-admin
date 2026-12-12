/** Shape of GET /api/buildings/[id]/scene */

export type Layout = { x: number; y: number; w: number; d: number };

/**
 * Placement of the floor-plan grid on a whole-building model, as fractions of the
 * model's bounding box: residential floors span bottom→top of its height, and the
 * grid covers the footprint minus the side insets. rotation turns the grid.
 */
export type Overlay = {
  bottom: number;
  top: number;
  left: number;
  right: number;
  front: number;
  back: number;
  rotation: 0 | 90 | 180 | 270;
};

export const DEFAULT_OVERLAY: Overlay = { bottom: 0, top: 1, left: 0.02, right: 0.02, front: 0.02, back: 0.02, rotation: 0 };

export type Bill = {
  kind: "invoice" | "maintenance-fee" | "utility-bill";
  id: string;
  code: string;
  label: string;
  amount: string;
  dueDate: string;
  status: string;
  overdue: boolean;
};

export type Panorama = { id: string; title: string; imageUrl: string };

export type SceneUnit = {
  id: string;
  floorId: string | null;
  buildingId?: string | null;
  buildingName: string;
  floorName: string;
  unitNumber: string;
  interiorModelUrl?: string | null;
  status: string;
  type: string;
  size: number | null;
  bedrooms: number;
  bathrooms: number;
  monthlyFee: string;
  isServiceApartment: boolean;
  isOffice: boolean;
  layout: Layout | null;
  residents: { id: string; name: string; phone: string; type: string }[];
  bills: Bill[];
  totalDue: string;
  maintenance: { id: string; code: string; category: string; priority: string; status: string; date: string; technician: string }[];
  complaints: { id: string; code: string; subject: string; status: string; date: string }[];
  panoramas: Panorama[];
  flags: { unpaid: number; overdue: boolean; maintenance: number; urgent: boolean; complaints: number };
};

export type SceneFloor = { id: string; name: string; level: number; type: string; buildingId?: string; buildingName?: string };

export type SceneBuilding = {
  color?: string;
  floorCount?: number;
  id: string;
  code: string;
  name: string;
  layoutCols: number;
  layoutRows: number;
  floorHeight: number;
  modelScale: number;
  /** "building": one model of the whole building; "unit": one apartment model repeated in every unit */
  modelKind: "building" | "unit";
  /** Where unit zones sit on a whole-building model; null = auto-detect */
  modelOverlay: Overlay | null;
  modelUrl: string | null;
  modelFileName: string | null;
  panoramas: Panorama[];
};

export type SceneData = {
  building: SceneBuilding;
  /** Per-building model settings for the combined view. */
  buildings?: SceneBuilding[];
  /** Stable tower slot in the shared site model, also used by the layout editor. */
  siteTower?: { index: number; count: number };
  floors: SceneFloor[];
  units: SceneUnit[];
  summary: Record<string, number>;
};

export const STATUS_COLORS: Record<string, string> = {
  Occupied: "#1c7ed6",
  Available: "#2f9e44",
  Maintenance: "#f08c00",
  Reserved: "#868e96",
};

export const statusColor = (status: string) => STATUS_COLORS[status] ?? "#adb5bd";
