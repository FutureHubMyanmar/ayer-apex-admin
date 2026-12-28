"use client";


import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BuildingPreview } from "@/components/three/building-preview";
import { useBuildingModel } from "@/components/three/use-building-model";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Anchor, Badge, Box, Button, Center, Grid, Group, List, Loader, NumberInput, Paper, Select,
  SegmentedControl, Stack, Switch, Text,
  RangeSlider, Slider,
} from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconArrowsMaximize, IconBuildingSkyscraper, IconCopy, IconCube, IconDeviceFloppy, IconEraser, IconEye, IconLayoutGrid,
  IconAlertTriangle, IconTrash,
} from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useResourceList, useResourceOptions } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import visitorStyles from "@/components/visitor/visitor-pass-create.module.css";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import visualStyles from "../property-visual.module.css";
import { FileUploadField } from "@/components/crud/field-inputs";
import { overlaps, resolveFloorLayout } from "@/components/three/layout";
import { DEFAULT_OVERLAY, type Layout, type Overlay, type SceneData } from "@/components/three/types";
import type { ModelMatch } from "@/components/three/building-scene";
import { towerFootprint } from "@/components/three/scene-layout";

const T = {
  en: {
    title: "3D Layout Editor",
    subtitle: "Design each floor: drag units on the grid to position them, drag the corner handle to resize. The 3D view is built from this layout.",
    grid: "Floor plan grid", cols: "Columns", rows: "Rows", height: "Storey height (m)", floor: "Floor",
    auto: "Auto-arrange floor", clear: "Clear floor", copy: "Copy layout to all floors", save: "Save layout", preview: "Open 3D View",
    autoBadge: "auto", overlap: "Overlapping units",
    overlapHelp: "Select a unit to bring it forward. Drag it to move it or drag its lower-right corner to resize it.",
    overlapsWith: "Overlaps with", autoPlaceUnit: (unit: string) => `Auto-place ${unit}`,
    noFloor: "Units without a floor (assign a floor on the Units page to show them in 3D):",
    model: "Import 3D model (.glb)", modelHelp: "Optional. Export your building from Blender, SketchUp, 3ds Max, etc. as .glb.",
    modelRules: ["Optional: name each unit's object exactly as its unit number (e.g. A-101) to colour that object itself.", "Without such names, units are drawn as coloured zones on the model — align them below.", "Any size unit works (mm, cm, m): the model is scaled so each floor is one storey high."],
    current: "Current model", scale: "Model scale", saveModel: "Save model settings", removeModel: "Remove model",
    unsaved: "Unsaved changes", saved: "Layout saved", copyConfirm: "Copy this floor's positions to every other floor? Units are matched in unit-number order.",
    cell: "1 cell = 4 m", noBuildings: "No buildings yet.",
    previewBlocks: "Blocks", previewModel: "3D Model", labels: "Floor labels",
    kind: "What does this model show?",
    kindUnit: "One apartment (repeat in every unit)", kindBuilding: "The whole building",
    kindUnitHelp: "The model is placed in every unit position from the grid on the left, sized to fit the unit. The floor under each unit shows its status colour, and clicking it opens the unit.",
    kindBuildingHelp: "The model is shown as one building. Objects named with a unit number (e.g. A-101) are coloured and clickable; otherwise each unit is drawn as a coloured zone on its floor.",
    align: "Align unit zones", alignHelp: "Move the sliders until the coloured boxes sit on the building's apartments in the preview.",
    band: "Residential floors (% of model height)", bandHelp: (n: number) => `${n} floor(s) from the Floors page are spread evenly across this band. Add floors there if the building has more.`,
    insetLeft: "Left margin", insetRight: "Right margin", insetFront: "Front margin", insetBack: "Back margin", rotate: "Turn grid",
    saveAlign: "Save alignment", resetAlign: "Reset to auto", autoBadge2: "auto-detected",
    reuseModel: "Use another building's model", chooseSource: "Choose a building with an uploaded model",
    sharedHelp: "For two towers in one file, use the same model for both buildings and select a different tower below.",
    footprint: "This building's area", wholeModel: "Whole model", leftTower: "Left tower", rightTower: "Right tower",
    bottomHeight: "Bottom height (%)", topHeight: "Top height (%)",
    verticalHelp: "Set the bottom and top of this tower's occupied floors. Unit zones move while the model stays fixed.",
  },
  mm: {
    title: "3D Layout ပြင်ဆင်ရန်",
    subtitle: "အထပ်တစ်ထပ်စီကို ဒီဇိုင်းဆွဲပါ — အခန်းများကို grid ပေါ်တွင် ဆွဲရွှေ့ပါ၊ ထောင့်မှ ဆွဲ၍ အရွယ်ပြောင်းပါ။ 3D မြင်ကွင်းကို ဤ layout မှ တည်ဆောက်ပါသည်။",
    grid: "Floor plan grid", cols: "ကော်လံ", rows: "အတန်း", height: "အထပ်အမြင့် (m)", floor: "အထပ်",
    auto: "အလိုအလျောက် စီရန်", clear: "အထပ်ကို ရှင်းရန်", copy: "အထပ်အားလုံးသို့ ကူးရန်", save: "Layout သိမ်းရန်", preview: "3D မြင်ကွင်း ဖွင့်ရန်",
    autoBadge: "auto", overlap: "နေရာထပ်နေတဲ့ အခန်းများ",
    overlapHelp: "အခန်းတစ်ခန်းကို ရွေးပြီး ရှေ့ကို ထုတ်ကြည့်ပါ။ နေရာရွှေ့ဖို့ အကွက်ကို ဆွဲပါ။ အရွယ်ပြောင်းဖို့ ညာဘက်အောက်ထောင့်ကို ဆွဲပါ။",
    overlapsWith: "နေရာထပ်နေတဲ့ အခန်း", autoPlaceUnit: (unit: string) => `${unit} ကို အလိုအလျောက် နေရာချရန်`,
    noFloor: "အထပ် မသတ်မှတ်ရသေးသော အခန်းများ (3D တွင် ပြရန် Units စာမျက်နှာတွင် အထပ် သတ်မှတ်ပါ):",
    model: "3D model ထည့်ရန် (.glb)", modelHelp: "မဖြစ်မနေ မလိုပါ။ Blender, SketchUp, 3ds Max စသည်မှ .glb အဖြစ် export လုပ်ပါ။",
    modelRules: ["မဖြစ်မနေ မလို: အခန်း object ကို အခန်းနံပါတ် (ဥပမာ A-101) နာမည်ပေးထားရင် အဲ့ object ကိုယ်တိုင် အရောင်ပြောင်းပါမယ်။", "နာမည်မပေးထားရင် အခန်းတွေကို model ပေါ်မှာ အရောင်ဇုန်အဖြစ် ဆွဲပေးပါမယ် — အောက်မှာ ချိန်ညှိပါ။", "ယူနစ် ဘာဖြစ်ဖြစ် (mm, cm, m) ရပါတယ်: အထပ်တစ်ထပ် = storey height ဖြစ်အောင် အလိုအလျောက် ချိန်ပေးပါမယ်။"],
    current: "လက်ရှိ model", scale: "Model အရွယ်", saveModel: "Model ဆက်တင် သိမ်းရန်", removeModel: "Model ဖယ်ရန်",
    unsaved: "မသိမ်းရသေးသော ပြောင်းလဲမှုများ", saved: "Layout သိမ်းပြီးပါပြီ", copyConfirm: "ဤအထပ်၏ နေရာများကို အခြားအထပ်အားလုံးသို့ ကူးမလား? အခန်းနံပါတ် အစဉ်အတိုင်း ကိုက်ညီစေပါမည်။",
    cell: "1 ကွက် = 4 m", noBuildings: "အဆောက်အအုံ မရှိသေးပါ။",
    previewBlocks: "အတုံးပုံစံ", previewModel: "3D Model", labels: "အထပ်အမည်",
    kind: "ဒီ model က ဘာကို ပြတာလဲ?",
    kindUnit: "အခန်းတစ်ခန်း (အခန်းတိုင်းမှာ ထပ်ပြ)", kindBuilding: "အဆောက်အအုံ တစ်ခုလုံး",
    kindUnitHelp: "ဘယ်ဘက်က grid ပေါ်ရှိ အခန်းနေရာတိုင်းမှာ model ကို အခန်းအရွယ်နဲ့ကိုက်အောင် ချထားပါမယ်။ အခန်းအောက်ခြေမှာ status အရောင်ပြပြီး နှိပ်ရင် အခန်းအချက်အလက် ပေါ်ပါမယ်။",
    kindBuildingHelp: "Model ကို အဆောက်အအုံတစ်ခုလုံးအဖြစ် ပြပါမယ်။ အခန်းနံပါတ် (ဥပမာ A-101) နာမည်ပေးထားတဲ့ object တွေကို အရောင်ခွဲပြပါမယ်။ မပေးထားရင် အခန်းတစ်ခန်းစီကို သူ့အထပ်မှာ အရောင်ဇုန်အဖြစ် ဆွဲပေးပါမယ်။",
    align: "Unit zone များ ချိန်ညှိရန်", alignHelp: "Preview ထဲမှာ အရောင်အကွက်တွေ အဆောက်အအုံရဲ့ အခန်းတွေပေါ် ကိုက်တဲ့အထိ slider တွေကို ရွှေ့ပါ။",
    band: "လူနေအထပ်များ (model အမြင့်၏ %)", bandHelp: (n: number) => `Floors စာမျက်နှာက အထပ် ${n} ထပ်ကို ဒီအပိုင်းထဲမှာ ညီညီ ခွဲပြပါမယ်။ အဆောက်အအုံမှာ အထပ်ပိုရှိရင် Floors မှာ ထပ်ထည့်ပါ။`,
    insetLeft: "ဘယ်ဘက် အနား", insetRight: "ညာဘက် အနား", insetFront: "ရှေ့ဘက် အနား", insetBack: "နောက်ဘက် အနား", rotate: "Grid လှည့်ရန်",
    saveAlign: "ချိန်ညှိမှု သိမ်းရန်", resetAlign: "အလိုအလျောက် ပြန်ထားရန်", autoBadge2: "အလိုအလျောက် ရှာထား",
    reuseModel: "အခြား building ၏ model ကိုသုံးရန်", chooseSource: "Model တင်ထားသော building ရွေးပါ",
    sharedHelp: "Model တစ်ဖိုင်မှာ tower နှစ်ခုပါလျှင် building နှစ်ခုလုံးမှာ model တစ်ခုတည်းသုံးပြီး အောက်တွင် ဘယ်/ညာ tower ကို သီးခြားရွေးပါ။",
    footprint: "ဤ building ၏နေရာ", wholeModel: "Model တစ်ခုလုံး", leftTower: "ဘယ်ဘက် tower", rightTower: "ညာဘက် tower",
    bottomHeight: "အောက်ဆုံးအမြင့် (%)", topHeight: "အပေါ်ဆုံးအမြင့် (%)",
    verticalHelp: "Tower ၏ လူနေအထပ်များ စတင်/ဆုံးသည့်အမြင့်ကို သတ်မှတ်ပါ။ Model မရွေ့ဘဲ unit zone များကို ချိန်ညှိပေးပါမည်။",
  },
};

const byNumber = (a: { unitNumber: string }, b: { unitNumber: string }) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true });

export default function LayoutEditorPage() {
  return (
    <Suspense fallback={<Center py={120}><Loader color="apex" /></Center>}>
      <LayoutEditor />
    </Suspense>
  );
}

function LayoutEditor() {
  const { lang } = useTranslation();
  const t = T[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const buildings = useResourceOptions("buildings");
  const requestedBuilding = params.get("building");
  const buildingId = requestedBuilding && requestedBuilding !== "all" ? requestedBuilding : buildings[0]?.value ?? null;
  const { rows: buildingRows } = useResourceList("buildings");
  const modelSources = buildingRows.filter((b) => b.id !== buildingId && b._raw.modelFileId && b._raw.modelKind !== "unit");

  const { data, isLoading } = useQuery({
    queryKey: ["scene", buildingId],
    queryFn: () => api<SceneData>(`/api/buildings/${buildingId}/scene`),
    enabled: !!buildingId,
  });

  const [cols, setCols] = useState(6);
  const [rows, setRows] = useState(4);
  const [floorHeight, setFloorHeight] = useState(3);
  const [positions, setPositions] = useState<Record<string, Layout | null>>({});
  const [floorId, setFloorId] = useState<string | null>(null);
  const [selectedOverlapId, setSelectedOverlapId] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modelScale, setModelScale] = useState<number | string>(1);
  const [previewMode, setPreviewMode] = useState<"blocks" | "model">("blocks");
  const hasModel = !!data?.building.modelUrl;
  useEffect(() => setPreviewMode(hasModel ? "model" : "blocks"), [hasModel]);
  const [showLabels, setShowLabels] = useState(true);
  const { sceneData, residenceDusk } = useBuildingModel(data, previewMode);

  // Unit-zone alignment on a whole-building model (null = use the auto-detected band)
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [overlayDirty, setOverlayDirty] = useState(false);
  const [autoOverlay, setAutoOverlay] = useState<Overlay | null>(null);
  const [zonesActive, setZonesActive] = useState(false);
  const onModelMatch = useCallback((m: ModelMatch) => (setAutoOverlay(m.autoOverlay), setZonesActive(m.zones)), []);
  useEffect(() => {
    if (!data) return;
    setOverlay(data.building.modelOverlay ?? null);
    setOverlayDirty(false);
  }, [data]);
  const effectiveOverlay = overlay ?? autoOverlay ?? DEFAULT_OVERLAY;
  const changeOverlay = (patch: Partial<Overlay>) => {
    setOverlay({ ...effectiveOverlay, ...patch });
    setOverlayDirty(true);
  };

  // Load server state into the editor
  useEffect(() => {
    if (!data) return;
    setCols(data.building.layoutCols);
    setRows(data.building.layoutRows);
    setFloorHeight(data.building.floorHeight);
    setModelScale(data.building.modelScale);
    setPositions(Object.fromEntries(data.units.map((u) => [u.id, u.layout])));
    setFloorId((f) => (f && data.floors.some((x) => x.id === f) ? f : data.floors[0]?.id ?? null));
    setSelectedOverlapId(null);
    setDirty(false);
  }, [data]);

  const floorUnits = useMemo(() => (data?.units.filter((u) => u.floorId === floorId) ?? []).sort(byNumber), [data, floorId]);
  const resolved = useMemo(
    () => resolveFloorLayout(floorUnits.map((u) => ({ ...u, layout: positions[u.id] ?? null })), cols, rows),
    [floorUnits, positions, cols, rows]
  );
  const overlapping = useMemo(() => {
    const neighbors = new Map<string, string[]>();
    for (let i = 0; i < floorUnits.length; i++) {
      const first = floorUnits[i];
      for (let j = i + 1; j < floorUnits.length; j++) {
        const second = floorUnits[j];
        if (overlaps(resolved.get(first.id)!, resolved.get(second.id)!)) {
          neighbors.set(first.id, [...(neighbors.get(first.id) ?? []), second.unitNumber]);
          neighbors.set(second.id, [...(neighbors.get(second.id) ?? []), first.unitNumber]);
        }
      }
    }
    return neighbors;
  }, [floorUnits, resolved]);
  const selectedOverlap = floorUnits.find(({ id }) => id === selectedOverlapId && overlapping.has(id));

  const update = (next: Record<string, Layout | null>) => {
    setPositions((p) => ({ ...p, ...next }));
    setDirty(true);
  };

  const autoArrange = () =>
    update(Object.fromEntries(Array.from(resolveFloorLayout(floorUnits.map((u) => ({ ...u, layout: null })), cols, rows)).map(([id, l]) => [id, l])));
  const clearFloor = () => update(Object.fromEntries(floorUnits.map((u) => [u.id, null])));
  const copyToAll = () => {
    const source = floorUnits.map((u) => resolved.get(u.id)!);
    const next: Record<string, Layout | null> = {};
    for (const f of data?.floors ?? []) {
      if (f.id === floorId) continue;
      data!.units.filter((u) => u.floorId === f.id).sort(byNumber).forEach((u, i) => (next[u.id] = source[i] ? { ...source[i] } : null));
    }
    update(next);
    setCopyOpen(false);
  };

  const save = async () => {
    if (!data || !buildingId) return;
    setSaving(true);
    try {
      await api(`/api/buildings/${buildingId}/layout`, {
        method: "PUT",
        json: {
          layoutCols: Number(cols),
          layoutRows: Number(rows),
          floorHeight: Number(floorHeight),
          units: data.units.map((u) => {
            const l = positions[u.id];
            return { id: u.id, x: l?.x ?? null, y: l?.y ?? null, w: l?.w ?? 1, d: l?.d ?? 1 };
          }),
        },
      });
      setDirty(false);
      notifications.show({ color: "green", title: t.saved, message: data.building.name });
      qc.invalidateQueries({ queryKey: ["scene"] });
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const saveModel = async (values: { modelFileId?: string | null; modelScale?: number; modelKind?: "unit" | "building"; modelOverlay?: Overlay | null }) => {
    try {
      await api(`/api/resources/buildings/${buildingId}`, { method: "PATCH", json: values });
      notifications.show({ color: "green", title: "Saved", message: t.saveModel });
      qc.invalidateQueries();
      return true;
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
      return false;
    }
  };

  // Live preview uses the unsaved editor state
  const previewData = useMemo<SceneData | null>(
    () =>
      sceneData ? {
        ...sceneData,
        building: { ...sceneData.building, layoutCols: Number(cols) || 1, layoutRows: Number(rows) || 1, floorHeight: Number(floorHeight) || 3, modelScale: Number(modelScale) || 1, modelOverlay: overlay },
        units: sceneData.units.map((u) => ({ ...u, layout: positions[u.id] ?? null })),
      } : null,
    [sceneData, positions, cols, rows, floorHeight, modelScale, overlay]
  );

  const noFloorUnits = data?.units.filter((u) => !u.floorId) ?? [];
  const buildingSelect = <Select
    label={lang === "mm" ? "အဆောက်အအုံ" : "Building"}
    placeholder={lang === "mm" ? "အဆောက်အအုံ ရွေးပါ" : "Select building"}
    leftSection={<IconBuildingSkyscraper size={16} />}
    data={buildings}
    value={buildingId}
    onChange={(v) => v && router.replace(`/dashboard/3d-view/editor?building=${v}`)}
    allowDeselect={false}
  />;

  return (
    <Stack gap="lg" className={visualStyles.page} lang={lang === "mm" ? "my" : "en"}>
      <PageHeading
        contentClassName={visualStyles.editorHeading}
        headingClassName={visualStyles.editorHeadingRow}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />} title={t.title} subtitle={t.subtitle}
        action={
          <Group className={visualStyles.toolbar} justify="flex-end" gap="sm">
            <Button component={Link} href={`/dashboard/3d-view${buildingId ? `?building=${buildingId}` : ""}`} variant="filled" color="apex" leftSection={<IconEye size={16} />}>{t.preview}</Button>
            {buildingId && (
              <Button data-page-action="edit" component={Link} href={`/dashboard/3d-view/editor/unit-models?${new URLSearchParams({ building: buildingId })}`}
                variant="filled" color="apex" leftSection={<IconCube size={16} />}>
                {lang === "mm" ? "အခန်း Detail GLB များ" : "Apartment GLBs"}
              </Button>
            )}
          </Group>
        }
      />
      {buildings.length === 0 && !isLoading && <Alert color="blue">{t.noBuildings} <Link href="/dashboard/buildings">→ Buildings</Link></Alert>}
      {isLoading && <Center py="xl"><Loader color="apex" /></Center>}
      {!data && !isLoading && buildings.length > 0 && buildingSelect}

      {data && (
        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, lg: 7 }} miw={0}>
            <SectionCard title={t.grid} icon={<IconLayoutGrid size={18} />} iconTone="pink" variant="detail">
              <div className={visualStyles.editorFields}>
                <div className={visualStyles.editorBuilding}>{buildingSelect}</div>
                <NumberInput label={t.cols} placeholder={t.cols} min={1} max={60} value={cols} onChange={(v) => (setCols(Number(v) || 1), setDirty(true))} />
                <NumberInput label={t.rows} placeholder={t.rows} min={1} max={60} value={rows} onChange={(v) => (setRows(Number(v) || 1), setDirty(true))} />
                <NumberInput label={t.height} placeholder={t.height} min={1} max={20} step={0.5} decimalScale={1} value={floorHeight} onChange={(v) => (setFloorHeight(Number(v) || 3), setDirty(true))} />
                {data.floors.length > 0 && <Select label={t.floor} data={data.floors.map(f => ({ value:f.id, label:f.name }))}
                  value={floorId} allowDeselect={false} onChange={value => {
                    if (value) { setFloorId(value); setSelectedOverlapId(null); }
                  }} />}
              </div>
              <Text className={visualStyles.editorCellNote} size="xs" c="dimmed">{t.cell}</Text>
              <Group className={visualStyles.editorActions} gap="xs" mb="sm">
                <Button size="xs" variant="light" color="apex" leftSection={<IconLayoutGrid size={14} />} onClick={autoArrange}>{t.auto}</Button>
                <Button size="xs" variant="light" color="apex" leftSection={<IconEraser size={14} />} onClick={clearFloor}>{t.clear}</Button>
                <Button size="xs" variant="light" color="apex" leftSection={<IconCopy size={14} />} onClick={() => setCopyOpen(true)} disabled={data.floors.length < 2}>{t.copy}</Button>
              </Group>

              {overlapping.size > 0 && (
                <Alert title={t.overlap} color="red" icon={<IconAlertTriangle size={16} />} mb="sm">
                  <Stack gap="xs">
                    <Text size="sm">{t.overlapHelp}</Text>
                    <Group gap={6}>
                      {floorUnits.filter(({ id }) => overlapping.has(id)).map(({ id, unitNumber }) => (
                        <Button key={id} size="compact-sm" color="red" variant={id === selectedOverlap?.id ? "filled" : "light"}
                          aria-pressed={id === selectedOverlap?.id} onClick={() => setSelectedOverlapId(id)}>
                          {unitNumber}
                        </Button>
                      ))}
                    </Group>
                    {selectedOverlap && (
                      <Group gap="xs" justify="space-between">
                        <Text size="sm">{t.overlapsWith} {overlapping.get(selectedOverlap.id)?.join(", ")}</Text>
                        <Button size="compact-sm" variant="default" onClick={() => {
                          update({ [selectedOverlap.id]: null });
                          setSelectedOverlapId(null);
                        }}>
                          {t.autoPlaceUnit(selectedOverlap.unitNumber)}
                        </Button>
                      </Group>
                    )}
                  </Stack>
                </Alert>
              )}

              <FloorGrid
                units={floorUnits}
                resolved={resolved}
                explicit={positions}
                cols={cols}
                rows={rows}
                overlapping={overlapping}
                focusedId={selectedOverlap?.id}
                autoLabel={t.autoBadge}
                onChange={(id, l) => update({ [id]: l })}
              />

              {noFloorUnits.length > 0 && (
                <Alert color="yellow" mt="md" icon={<IconAlertTriangle size={16} />}>
                  <Text size="xs">{t.noFloor} {noFloorUnits.map((u) => u.unitNumber).join(", ")}</Text>
                </Alert>
              )}
            </SectionCard>
          </Grid.Col>

          <Grid.Col span={{ base: 12, lg: 5 }} miw={0} className={visualStyles.previewColumn}>
              <Paper className={visualStyles.editorPreview} withBorder radius="md" pos="relative" style={{ overflow: "hidden" }}>
                {previewData && previewData.floors.length > 0 ? (
                  <BuildingPreview data={previewData} mode={previewMode} residenceDusk={residenceDusk}
                    showLabels={showLabels} onSelect={() => {}} onModelMatch={onModelMatch}>
                    {hasModel && (
                      <SegmentedControl
                        pos="absolute"
                        top={10}
                        left={10}
                        size="xs"
                        value={previewMode}
                        onChange={(v) => setPreviewMode(v as "blocks" | "model")}
                        data={[{ value: "blocks", label: t.previewBlocks }, { value: "model", label: t.previewModel }]}
                        color="apex"
                      />
                    )}
                    <Paper pos="absolute" top={10} right={10} px={8} py={4} radius="sm" shadow="xs" style={{ background: "rgba(255,255,255,.9)" }}>
                      <Switch size="xs" label={t.labels} checked={showLabels} onChange={(e) => setShowLabels(e.currentTarget.checked)} color="apex" />
                    </Paper>
                  </BuildingPreview>
                ) : (
                  <Center h="100%"><Text c="dimmed" size="sm">No floors</Text></Center>
                )}
              </Paper>
          </Grid.Col>

          <Grid.Col span={12} miw={0}>
            <Stack gap="lg">
              <SectionCard title={t.model} icon={<IconCube size={18} />} iconTone="pink" variant="detail">
                <Text size="xs" c="dimmed" mb="sm">{t.modelHelp}</Text>
                <Text size="sm" fw={600} mb={6}>{t.kind}</Text>
                <SegmentedControl
                  fullWidth
                  orientation="vertical"
                  mb={6}
                  value={data.building.modelKind ?? "building"}
                  onChange={(v) => saveModel({ modelKind: v as "unit" | "building" })}
                  data={[{ value: "unit", label: t.kindUnit }, { value: "building", label: t.kindBuilding }]}
                  color="apex"
                />
                <Text size="xs" c="dimmed" mb="sm">{data.building.modelKind === "unit" ? t.kindUnitHelp : t.kindBuildingHelp}</Text>
                {data.building.modelKind !== "unit" && (
                  <List size="xs" mb="md" spacing={2}>
                    {t.modelRules.map((r) => <List.Item key={r}>{r}</List.Item>)}
                  </List>
                )}
                {data.building.modelUrl && (
                  <Group justify="space-between" mb="sm" wrap="nowrap">
                    <Text size="sm" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      {t.current}: <Anchor href={data.building.modelUrl} size="sm">{data.building.modelFileName}</Anchor>
                    </Text>
                    <Button data-page-action="delete" size="xs" color="red" variant="subtle" leftSection={<IconTrash size={14} />} onClick={() => saveModel({ modelFileId: null })}>
                      {t.removeModel}
                    </Button>
                  </Group>
                )}
                <FileUploadField label=".glb" value={null} onChange={(id) => id && saveModel({ modelFileId: id })} />
                {modelSources.length > 0 && (
                  <Select
                    mt="sm" label={t.reuseModel} placeholder={t.chooseSource} value={null}
                    data={modelSources.map((b) => ({ value: b.id, label: b.name + " — " + b.modelFileName }))}
                    onChange={(id) => {
                      const source = modelSources.find((b) => b.id === id);
                      if (source) saveModel({ modelFileId: source._raw.modelFileId, modelKind: "building", modelScale: source._raw.modelScale });
                    }}
                  />
                )}
                <Text size="xs" c="dimmed" mt="xs">{t.sharedHelp}</Text>
                {hasModel && data.building.modelKind !== "unit" && (
                  <Group mt="sm" align="flex-end">
                    <NumberInput label={t.scale} placeholder={t.scale} min={0.1} step={0.1} decimalScale={2} value={modelScale} onChange={setModelScale} style={{ flex: 1 }} />
                    <Button size="xs" variant="light" onClick={() => saveModel({ modelScale: Number(modelScale) || 1, modelOverlay: overlay })}>{t.saveModel}</Button>
                  </Group>
                )}
              </SectionCard>

              {data.building.modelKind !== "unit" && data.building.modelUrl && zonesActive && (
                <Paper withBorder radius="md" p="md">
                  <Group justify="space-between" mb={4}>
                    <Group gap="xs">
                      <IconArrowsMaximize size={18} color="var(--ayer-accent)" />
                      <Text fw={700}>{t.align}</Text>
                    </Group>
                    {!overlay && <Badge variant="light" color="teal">{t.autoBadge2}</Badge>}
                    {overlayDirty && <Badge variant="light" color="orange">{t.unsaved}</Badge>}
                  </Group>
                  <Text size="xs" c="dimmed" mb="md">{t.alignHelp}</Text>
                  <Text size="sm" fw={500} mb={6}>{t.footprint}</Text>
                  <Group gap={6} mb="md">
                    {([["whole", t.wholeModel], ["left", t.leftTower], ["right", t.rightTower]] as const).map(([side, label]) => (
                      <Button key={side} size="xs" variant="light" onClick={() => changeOverlay(towerFootprint(effectiveOverlay, side))}>{label}</Button>
                    ))}
                  </Group>

                  <Text size="sm" fw={500} mb={6}>{t.band}</Text>
                  <RangeSlider
                    min={0}
                    max={100}
                    minRange={5}
                    step={0.5}
                    value={[effectiveOverlay.bottom * 100, effectiveOverlay.top * 100]}
                    onChange={([b, tp]) => changeOverlay({ bottom: b / 100, top: tp / 100 })}
                    label={(v) => `${v}%`}
                    color="apex"
                    mb={4}
                  />
                  <Text size="xs" c={data.floors.length ? "dimmed" : "red"} mb="sm">{t.bandHelp(data.floors.length)}</Text>
                  <Grid gutter="sm" mb="xs">
                    <Grid.Col span={6}>
                      <NumberInput label={t.bottomHeight} placeholder={t.bottomHeight} min={0} max={Math.max(0, effectiveOverlay.top * 100 - 5)} step={0.5} decimalScale={1}
                        value={+(effectiveOverlay.bottom * 100).toFixed(1)}
                        onChange={(v) => changeOverlay({ bottom: Math.max(0, Math.min(Number(v) || 0, effectiveOverlay.top * 100 - 5)) / 100 })} />
                    </Grid.Col>
                    <Grid.Col span={6}>
                      <NumberInput label={t.topHeight} placeholder={t.topHeight} min={effectiveOverlay.bottom * 100 + 5} max={100} step={0.5} decimalScale={1}
                        value={+(effectiveOverlay.top * 100).toFixed(1)}
                        onChange={(v) => changeOverlay({ top: Math.min(100, Math.max(Number(v) || 0, effectiveOverlay.bottom * 100 + 5)) / 100 })} />
                    </Grid.Col>
                  </Grid>
                  <Text size="xs" c="dimmed" mb="md">{t.verticalHelp}</Text>

                  <Grid gutter="sm" mb="sm">
                    {([["left", t.insetLeft], ["right", t.insetRight], ["front", t.insetFront], ["back", t.insetBack]] as const).map(([k, label]) => (
                      <Grid.Col key={k} span={6}>
                        <Text size="xs" fw={500} mb={4}>{label}: {Math.round(effectiveOverlay[k] * 100)}%</Text>
                        <Slider min={0} max={Math.max(0, 95 - effectiveOverlay[k === "left" ? "right" : k === "right" ? "left" : k === "front" ? "back" : "front"] * 100)} step={0.5} value={effectiveOverlay[k] * 100} onChange={(v) => changeOverlay({ [k]: v / 100 })} label={null} color="apex" />
                      </Grid.Col>
                    ))}
                  </Grid>

                  <Text size="xs" fw={500} mb={4}>{t.rotate}</Text>
                  <SegmentedControl
                    size="xs"
                    mb="md"
                    value={String(effectiveOverlay.rotation)}
                    onChange={(v) => changeOverlay({ rotation: Number(v) as Overlay["rotation"] })}
                    data={["0", "90", "180", "270"].map((v) => ({ value: v, label: `${v}°` }))}
                    color="apex"
                  />

                  <Group gap="xs">
                    <Button size="sm" color="apex" leftSection={<IconDeviceFloppy size={14} />} disabled={!overlayDirty} onClick={() => saveModel({ modelOverlay: effectiveOverlay, modelScale: Number(modelScale) || 1 }).then((saved) => saved && setOverlayDirty(false))}>
                      {t.saveAlign}
                    </Button>
                    <Button size="sm" variant="subtle" color="gray" onClick={() => (setOverlay(null), setOverlayDirty(false), saveModel({ modelOverlay: null }))}>
                      {t.resetAlign}
                    </Button>
                  </Group>
                </Paper>
              )}
            </Stack>
          </Grid.Col>
        </Grid>
      )}
      {data && <div className={`${visitorStyles.actionBar} ${visualStyles.editorActionBar}`}><div>
        {dirty && <Badge color="orange" variant="light">{t.unsaved}</Badge>}
        <Button className={visitorStyles.createButton} color="apex" leftSection={<IconDeviceFloppy size={16} />} onClick={save} loading={saving} disabled={!dirty || overlapping.size > 0}>
          {t.save}
        </Button>
      </div></div>}
      <AdminModal opened={copyOpen} onClose={() => setCopyOpen(false)} title={t.copy} lang={lang === "mm" ? "my" : "en"}>
        <Text p="lg" size="sm">{t.copyConfirm}</Text>
        <AdminModalFooter><Button variant="default" onClick={() => setCopyOpen(false)}>{lang === "mm" ? "မလုပ်တော့ပါ" : "Cancel"}</Button><Button color="apex" onClick={copyToAll}>{t.copy}</Button></AdminModalFooter>
      </AdminModal>
    </Stack>
  );
}

// ---------------------------------------------------------------------------
// Draggable floor-plan grid
// ---------------------------------------------------------------------------

function FloorGrid({
  units,
  resolved,
  explicit,
  cols,
  rows,
  overlapping,
  focusedId,
  autoLabel,
  onChange,
}: {
  units: SceneData["units"];
  resolved: Map<string, Layout>;
  explicit: Record<string, Layout | null>;
  cols: number;
  rows: number;
  overlapping: ReadonlyMap<string, readonly string[]>;
  focusedId?: string;
  autoLabel: string;
  onChange: (id: string, l: Layout) => void;
}) {
  const { ref, width } = useElementSize();
  const rectangles = Array.from(resolved.values());
  const extraCols = Math.max(cols, ...rectangles.map((l) => l.x + l.w));
  const extraRows = Math.max(rows, ...rectangles.map((l) => l.y + l.d));
  const cell = Math.max(28, (width || 600) / cols);
  const rowHeight = Math.min(cell, 420 / rows);
  const drag = useRef<{ id: string; mode: "move" | "resize"; startX: number; startY: number; start: Layout } | null>(null);
  const focusedUnit = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusedId) focusedUnit.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [focusedId]);

  const onPointerDown = (e: React.PointerEvent, id: string, mode: "move" | "resize") => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id, mode, startX: e.clientX, startY: e.clientY, start: resolved.get(id)! };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = Math.round((e.clientX - d.startX) / cell);
    const dy = Math.round((e.clientY - d.startY) / rowHeight);
    const s = d.start;
    const next =
      d.mode === "move"
        ? { ...s, x: clamp(s.x + dx, 0, cols - s.w), y: clamp(s.y + dy, 0, rows - s.d) }
        : { ...s, w: clamp(s.w + dx, 1, cols - s.x), d: clamp(s.d + dy, 1, rows - s.y) };
    const cur = resolved.get(d.id)!;
    if (next.x !== cur.x || next.y !== cur.y || next.w !== cur.w || next.d !== cur.d || !explicit[d.id]) onChange(d.id, next);
  };
  const onPointerUp = () => (drag.current = null);

  return (
    <Box ref={ref} style={{ overflowX: "auto" }}>
      <Box
        pos="relative"
        w={extraCols * cell}
        h={extraRows * rowHeight}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          backgroundColor: "#f8f9fa",
          backgroundImage: "linear-gradient(#dee2e6 1px, transparent 1px), linear-gradient(90deg, #dee2e6 1px, transparent 1px)",
          backgroundSize: `${cell}px ${rowHeight}px`,
          border: "2px solid #adb5bd",
          borderRadius: 4,
          touchAction: "none",
          userSelect: "none",
        }}
      >
        {/* Shade positions beyond the configured grid. */}
        {extraRows > rows && <Box pos="absolute" left={0} top={rows * rowHeight} w={extraCols * cell} h={(extraRows - rows) * rowHeight} style={{ background: "rgba(250,82,82,.08)" }} />}
        {extraCols > cols && <Box pos="absolute" left={cols * cell} top={0} w={(extraCols - cols) * cell} h={rows * rowHeight} style={{ background: "rgba(250,82,82,.08)" }} />}
        {units.map((u) => {
          const l = resolved.get(u.id)!;
          const isAuto = !explicit[u.id];
          const bad = overlapping.has(u.id);
          const focused = u.id === focusedId;
          return (
            <Box
              key={u.id}
              ref={focused ? focusedUnit : undefined}
              title={u.unitNumber}
              pos="absolute"
              left={l.x * cell + 2}
              top={l.y * rowHeight + 2}
              w={l.w * cell - 4}
              h={l.d * rowHeight - 4}
              onPointerDown={(e) => onPointerDown(e, u.id, "move")}
              style={{
                background: isAuto ? "var(--mantine-color-apex-0)" : "var(--ayer-accent-tint)",
                zIndex: focused ? 1 : undefined,
                outline: focused ? "2px solid #c92a2a" : undefined,
                border: bad ? "2px solid #c92a2a" : isAuto ? "2px dashed var(--ayer-accent)" : "2px solid var(--mantine-color-apex-2)",
                borderRadius: 6,
                color: "var(--ayer-accent)",
                cursor: "grab",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                boxShadow: "0 1px 3px rgba(0,0,0,.25)",
              }}
            >
              <Text size="xs" fw={800} c="apex" lh={1.1}>{u.unitNumber}</Text>
              {isAuto && cell >= 40 && <Text size="9px" c="#921235">{autoLabel}</Text>}
              <Box
                pos="absolute"
                right={0}
                bottom={0}
                w={12}
                h={12}
                onPointerDown={(e) => onPointerDown(e, u.id, "resize")}
                style={{ cursor: "nwse-resize", background: "var(--ayer-accent)", borderTopLeftRadius: 4 }}
              />
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
