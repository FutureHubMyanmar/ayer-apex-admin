"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Alert, Anchor, Box, Button, Center, Chip, Group, Loader, Modal, Paper, Select, SegmentedControl, SimpleGrid,
  Slider, Stack, Switch, Text, TextInput, Title, Tooltip, ActionIcon,
} from "@mantine/core";
import { IconBuildingSkyscraper, IconFocus2, IconLayoutGrid, IconMaximize, IconSearch, IconView360, IconInfoCircle, IconCube } from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useResourceItem } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import { ResourceFormModal } from "@/components/crud/resource-form-modal";
import { createInteriorPlan } from "@/components/three/unit-interior-plan";
import { UnitFloorPlan } from "@/components/three/unit-floor-plan";
import { UnitHoverCard } from "@/components/three/unit-hover-card";
import styles from "@/components/three/unit-inspection.module.css";
import { UnitPanel } from "@/components/three/unit-panel";
import { useStatusColors } from "@/components/three/status-colors";
import { STATUS_COLORS, type Panorama, type SceneData } from "@/components/three/types";
import type { ModelMatch, SceneOptions } from "@/components/three/building-scene";
import { hasSceneModels } from "@/components/three/scene-layout";

// WebGL only runs in the browser
const BuildingScene = dynamic(() => import("@/components/three/building-scene"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="#014F86" /></Center>,
});
const UnitInteriorPreview = dynamic(() => import("@/components/three/unit-interior-preview"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="#014F86" /></Center>,
});
const PanoramaViewer = dynamic(() => import("@/components/three/panorama-viewer"), { ssr: false });

const STATUSES = Object.keys(STATUS_COLORS);

const T = {
  en: {
    title: "3D Building View",
    subtitle: "Hover over a unit to preview its floor plan. Select the unit to keep its summary open, or select the plan to enlarge it in 3D.",
    samplePlan: "Illustrative layout", showInfo: "Show unit information", back: "Back to building", backToSummary: "Back to unit summary",
    building: "Building", editor: "Layout Editor", tours: "360° Tours", blocks: "Blocks", model: "3D Model",
    floor: "Floor", allFloors: "All floors", explode: "Floor spacing", search: "Unit or resident…",
    markers: "Alert markers", labels: "Floor labels", rotate: "Auto rotate", ghost: "See-through model", reset: "Reset view", editColors: "Edit colours",
    total: "Units", occupancy: "Occupancy", residents: "Residents", unpaidUnits: "Units with unpaid bills", maintenanceUnits: "Units with open maintenance",
    loadFailed: "The 3D view couldn’t load its building data. Check the connection and try again.", retry: "Try again",
    bothTowers: "Both towers", allBuildings: "All buildings",
    noBuildings: "No buildings yet.", noFloors: "This building has no floors yet.",
    legendOverdue: "Overdue bill", legendUnpaid: "Unpaid bill", legendMaint: "Open maintenance", legendComplaint: "Open complaint",
    buildingTours: "360° photos of this building",
    matched: (m: number, n: number) => `${m} of ${n} units matched to objects in the 3D model.`,
    unmatchedHint: "Name objects in the model with their unit number (e.g. A-101) so they can be coloured and clicked. Unmatched:",
    zonesTitle: "Units are shown as coloured zones on the model",
    zonesHint: "The model has no objects named after units, so each unit from the Layout Editor grid is drawn as a see-through box on its floor. Click a box to see and edit the unit. If the boxes don't line up with the building, adjust them under \"Align unit zones\" in the Layout Editor.",
    individualModels: "Individual building models", siteModel: "Site 3D model",
    siteModelHelp: "One model contains all towers. Units are assigned to separate tower areas; adjust each area in the Layout Editor.",
    noModel: "No 3D model uploaded. Upload a .glb file in the Layout Editor.",
  },
  mm: {
    title: "3D အဆောက်အအုံ မြင်ကွင်း",
    subtitle: "အခန်းပေါ် မောက်စ်တင်ရင် ကြမ်းခင်းပုံသေးကို မြင်ရပါမယ်။ အချက်အလက်တွေကို ဆက်ကြည့်ဖို့ အခန်းကို နှိပ်ပါ။ 3D အကြီးကြည့်ဖို့ ကြမ်းခင်းပုံကို နှိပ်ပါ။",
    samplePlan: "အခန်းဖွဲ့စည်းပုံ နမူနာ", showInfo: "အခန်းအချက်အလက် ကြည့်ရန်", back: "အဆောက်အအုံသို့ ပြန်ရန်", backToSummary: "အခန်းအကျဉ်းချုပ်သို့ ပြန်ရန်",
    building: "အဆောက်အအုံ", editor: "Layout ပြင်ရန်", tours: "360° ဓာတ်ပုံများ", blocks: "အတုံးပုံစံ", model: "3D Model",
    floor: "အထပ်", allFloors: "အထပ်အားလုံး", explode: "အထပ်ခြားအကွာ", search: "အခန်း သို့မဟုတ် နေထိုင်သူ…",
    markers: "သတိပေး အမှတ်အသား", labels: "အထပ်အမည်", rotate: "အလိုအလျောက် လှည့်", ghost: "Model ကို ဖောက်မြင်", reset: "မူလမြင်ကွင်း", editColors: "အရောင် ပြင်ရန်",
    total: "အခန်းများ", occupancy: "နေထိုင်မှုနှုန်း", residents: "နေထိုင်သူများ", unpaidUnits: "ငွေမပေးရသေးသော အခန်း", maintenanceUnits: "ပြင်ဆင်ရန်ရှိသော အခန်း",
    loadFailed: "3D မြင်ကွင်းအတွက် အဆောက်အအုံအချက်အလက်ကို ဖတ်မရပါ။ ချိတ်ဆက်မှု စစ်ပြီး ပြန်စမ်းပါ။", retry: "ပြန်စမ်းရန်",
    bothTowers: "တာဝါနှစ်လုံးလုံး", allBuildings: "အဆောက်အအုံအားလုံး",
    noBuildings: "အဆောက်အအုံ မရှိသေးပါ။", noFloors: "ဤအဆောက်အအုံတွင် အထပ်များ မရှိသေးပါ။",
    legendOverdue: "ရက်လွန်ငွေ", legendUnpaid: "မပေးရသေးသောငွေ", legendMaint: "ပြင်ဆင်ရန်", legendComplaint: "တိုင်ကြားချက်",
    buildingTours: "ဤအဆောက်အအုံ၏ 360° ဓာတ်ပုံများ",
    matched: (m: number, n: number) => `အခန်း ${n} ခုအနက် ${m} ခုကို 3D model ထဲက object နှင့် ကိုက်ညီပါသည်။`,
    unmatchedHint: "Model ထဲက object များကို အခန်းနံပါတ် (ဥပမာ A-101) ဖြင့် နာမည်ပေးထားပါ။ မကိုက်ညီသေးသော အခန်းများ:",
    zonesTitle: "အခန်းများကို model ပေါ်တွင် အရောင်ဇုန်များအဖြစ် ပြထားပါသည်",
    zonesHint: "Model ထဲတွင် အခန်းနံပါတ်ဖြင့် နာမည်ပေးထားသော object မရှိသဖြင့် Layout Editor grid ရှိ အခန်းတစ်ခုစီကို ၎င်း၏အထပ်တွင် ဖောက်မြင်အကွက်အဖြစ် ဆွဲထားပါသည်။ အကွက်ကို နှိပ်ပြီး အခန်းကို ကြည့်/ပြင်နိုင်ပါသည်။ အဆောက်အအုံနှင့် မကိုက်ပါက Layout Editor ရှိ \"Unit zone များ ချိန်ညှိရန်\" တွင် ပြင်ပါ။",
    individualModels: "အဆောက်အအုံအလိုက် 3D model", siteModel: "Site ၏ 3D model",
    siteModelHelp: "Model တစ်ခုတည်းထဲမှာ tower အားလုံးကိုပြပြီး unit များကို tower အလိုက် ခွဲပြပါသည်။ နေရာတစ်ခုစီကို Layout ပြင်ရန်တွင် ချိန်ညှိနိုင်ပါသည်။",
    noModel: "3D model မတင်ရသေးပါ။ Layout ပြင်ရန် စာမျက်နှာတွင် .glb ဖိုင် တင်ပါ။",
  },
};

export default function ThreeDViewPage() {
  return (
    <Suspense fallback={<Center py={120}><Loader color="#014F86" /></Center>}>
      <ThreeDView />
    </Suspense>
  );
}

function ThreeDView() {
  const { lang } = useTranslation();
  const l = lang === "mm" ? "mm" : "en";
  const t = T[l];
  const { colors: STATUS_COLOR } = useStatusColors();
  const router = useRouter();
  const params = useSearchParams();
  const site = useQuery({
    queryKey: ["scene", "all-buildings"],
    queryFn: () => api<SceneData>("/api/buildings/all/scene"),
  });
  const requestedBuilding = params.get("building");
  const buildingId = site.data?.buildings?.find((b) => b.id === requestedBuilding)?.id ?? "all";
  const tower = useQuery({
    queryKey: ["scene", buildingId],
    queryFn: () => api<SceneData>(`/api/buildings/${buildingId}/scene`),
    enabled: buildingId !== "all",
  });
  const { data, isLoading, isError, isFetching, refetch } = buildingId === "all" ? site : tower;
  useEffect(() => {
    if (site.isSuccess && requestedBuilding && requestedBuilding !== "all" && buildingId === "all") {
      router.replace("/dashboard/3d-view");
    }
  }, [site.isSuccess, requestedBuilding, buildingId, router]);

  const [options, setOptions] = useState<SceneOptions>({
    mode: "blocks",
    floorFilter: null,
    explode: 0.15,
    visibleStatuses: STATUSES,
    showMarkers: true,
    showLabels: true,
    autoRotate: false,
    ghostModel: true,
  });
  const set = <K extends keyof SceneOptions>(k: K, v: SceneOptions[K]) => setOptions((o) => ({ ...o, [k]: v }));
  const [siteModelId, setSiteModelId] = useState<string | null>(null);
  const siteModels = data?.buildings?.filter((b) => b.modelKind === "building" && b.modelUrl) ?? [];
  const siteModel = siteModelId === "individual" ? undefined : siteModels.find((b) => b.id === siteModelId)
    ?? siteModels.find((b) => b.modelUrl === data?.building.modelUrl);
  const sceneData = useMemo(() => data && data.building.id === "all" ? {
    ...data,
    building: { ...data.building, modelUrl: siteModel?.modelUrl ?? null, modelFileName: siteModel?.modelFileName ?? null, modelScale: siteModel?.modelScale ?? 1 },
  } : data, [data, siteModel]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelHoverDismiss = useCallback(() => clearTimeout(hoverTimeout.current), []);
  useEffect(() => cancelHoverDismiss, [cancelHoverDismiss]);
  const hoverUnit = useCallback((id: string | null) => {
    cancelHoverDismiss();
    if (id) {
      setHoveredId(id);
    } else {
      // Give the pointer time to cross the gap between the unit and its preview.
      hoverTimeout.current = setTimeout(() => {
        if (!summaryRef.current?.matches(":hover, :focus-within")) setHoveredId(null);
      }, 600);
    }
  }, [cancelHoverDismiss]);
  const recordsRef = useRef<HTMLElement>(null);
  const [unitView, setUnitView] = useState<"summary" | "interior" | "info">("summary");
  const selectUnit = useCallback((id: string | null, view: "summary" | "interior" = "summary") => {
    setSelectedId(id);
    setHoveredId(null);
    setUnitView(view);
  }, []);
  const [search, setSearch] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [panorama, setPanorama] = useState<Panorama | null>(null);
  const [create, setCreate] = useState<{ resource: "maintenance-requests" | "invoices" | "residents"; unitId: string } | null>(null);
  const [editUnitId, setEditUnitId] = useState<string | null>(null);
  const editUnit = useResourceItem("units", editUnitId ?? undefined);
  const [match, setMatch] = useState<ModelMatch | null>(null);
  const onModelMatch = useCallback((m: ModelMatch) => setMatch(m), []);

  // Reset per-building state when switching buildings
  useEffect(() => {
    selectUnit(null);
    setMatch(null);
    setOptions((o) => ({ ...o, floorFilter: null }));
  }, [buildingId, selectUnit]);

  // ?unit=<id> (e.g. from the dashboard card) opens that unit
  const unitParam = params.get("unit");
  const linkedUnit = unitParam && data?.units.some((u) => u.id === unitParam) ? unitParam : null;
  useEffect(() => {
    if (linkedUnit) selectUnit(linkedUnit);
  }, [linkedUnit, selectUnit]);

  // Open in model mode when the building has an uploaded model (re-checked when the building changes or a model is added/removed)
  const hasModel = hasSceneModels(data);
  useEffect(() => {
    if (data) setOptions((o) => ({ ...o, mode: hasModel ? "model" : "blocks" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.building.id, hasModel]);

  const highlightIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !data) return null;
    return new Set(
      data.units.filter((u) => u.unitNumber.toLowerCase().includes(q) || u.residents.some((r) => r.name.toLowerCase().includes(q))).map((u) => u.id)
    );
  }, [search, data]);

  // A single search hit opens that unit
  const searchHit = highlightIds?.size === 1 ? Array.from(highlightIds)[0] : null;
  useEffect(() => {
    if (searchHit) selectUnit(searchHit);
  }, [searchHit, selectUnit]);

  const selected = data?.units.find((u) => u.id === selectedId) ?? null;
  const stage = selected ? unitView : "building";
  const showInfo = stage === "info";
  useEffect(() => {
    const panel = recordsRef.current;
    // On small screens the information follows the interior vertically.
    if (showInfo && panel && getComputedStyle(panel.parentElement!).flexDirection === "column") {
      panel.scrollIntoView({ block: "nearest" });
    }
  }, [showInfo]);
  const hovered = hoveredId && hoveredId !== selectedId ? data?.units.find((u) => u.id === hoveredId
    && (!options.floorFilter || u.floorId === options.floorFilter) && options.visibleStatuses.includes(u.status)) : null;
  const summaryUnit = stage === "summary" ? selected : stage === "building" ? hovered : null;
  const thumbnailPlan = useMemo(() => summaryUnit ? createInteriorPlan(summaryUnit) : null, [summaryUnit]);
  const owner = data?.building.id === "all" ? data.buildings?.find((b) => b.id === selected?.buildingId) : data?.building;
  const floorName = (id: string | null) => data?.floors.find((f) => f.id === id)?.name ?? "-";
  const s = data?.summary;
  const buildingOptions = site.data?.buildings?.map(({ id, name }) => ({ value: id, label: name })) ?? [];

  return (
    <Stack gap="lg" p="md">
      <Group justify="space-between" align="flex-end">
        <Stack gap={4} maw={720}>
          <Title order={2} c="#014F86">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group>
          <Select
            w={220}
            leftSection={<IconBuildingSkyscraper size={16} />}
            placeholder={t.building}
            data={[{ value: "all", label: buildingOptions.length === 2 ? t.bothTowers : t.allBuildings }, ...buildingOptions]}
            value={buildingId}
            onChange={(v) => v && router.replace(`/dashboard/3d-view?building=${v}`)}
            allowDeselect={false}
          />
          <Button component={Link} href={`/dashboard/3d-view/editor${buildingId && buildingId !== "all" ? `?building=${buildingId}` : ""}`} variant="light" leftSection={<IconLayoutGrid size={16} />}>{t.editor}</Button>
          <Button component={Link} href="/dashboard/3d-view/tours" variant="light" color="teal" leftSection={<IconView360 size={16} />}>{t.tours}</Button>
        </Group>
      </Group>

      {!data && isError ? (
        <Alert color="red" icon={<IconInfoCircle size={16} />}>
          <Text size="sm">{t.loadFailed}</Text>
          <Button mt="xs" size="xs" variant="light" loading={isFetching} onClick={() => void refetch()}>{t.retry}</Button>
        </Alert>
      ) : data?.building.id === "all" && data.buildings?.length === 0 ? (
        <Alert icon={<IconInfoCircle size={16} />} color="blue">
          {t.noBuildings} <Link href="/dashboard/buildings">→ Buildings</Link>
        </Alert>
      ) : (
        <>
          {s && (
            <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="sm">
              <Stat label={t.total} value={s.total} />
              <Stat label={t.occupancy} value={`${s.total ? Math.round((s.Occupied / s.total) * 100) : 0}%`} color={STATUS_COLOR.Occupied} />
              <Stat label="Occupied" value={s.Occupied} color={STATUS_COLOR.Occupied} />
              <Stat label="Available" value={s.Available} color={STATUS_COLOR.Available} />
              <Stat label={t.unpaidUnits} value={s.unpaidUnits} color="#e03131" />
              <Stat label={t.maintenanceUnits} value={s.maintenanceUnits} color="#fd7e14" />
            </SimpleGrid>
          )}

          <Paper withBorder radius="md" p="sm">
            <Group gap="md" wrap="wrap" align="flex-end">
              <SegmentedControl
                value={options.mode}
                onChange={(v) => set("mode", v as SceneOptions["mode"])}
                data={[
                  { label: t.blocks, value: "blocks" },
                  { label: t.model, value: "model", disabled: !hasModel },
                ]}
                color="#014F86"
              />
              {buildingId === "all" && options.mode === "model" && siteModels.length > 0 && (
                <Select w={260} size="sm" label={t.siteModel}
                  data={[{ value: "individual", label: t.individualModels }, ...siteModels.map((b) => ({ value: b.id, label: b.modelFileName + " (" + b.name + ")" }))]}
                  value={siteModel?.id ?? "individual"} onChange={setSiteModelId} allowDeselect={false} />
              )}
              <Select
                w={170}
                size="sm"
                label={t.floor}
                data={[{ value: "", label: t.allFloors }, ...(data?.floors.map((f) => ({ value: f.id, label: buildingId === "all" && f.buildingName ? `${f.buildingName} · ${f.name}` : f.name })) ?? [])]}
                value={options.floorFilter ?? ""}
                onChange={(v) => set("floorFilter", v || null)}
                allowDeselect={false}
              />
              <Box w={160}>
                <Text size="sm" fw={500} mb={6}>{t.explode}</Text>
                <Slider min={0} max={2} step={0.05} value={options.explode} onChange={(v) => set("explode", v)} label={null} color="#014F86" />
              </Box>
              <TextInput size="sm" w={200} leftSection={<IconSearch size={14} />} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
              <Chip.Group multiple value={options.visibleStatuses} onChange={(v) => set("visibleStatuses", v)}>
                <Group gap={6}>
                  {STATUSES.map((st) => (
                    <Chip key={st} value={st} size="xs" color={STATUS_COLOR[st]} variant="light">{st}</Chip>
                  ))}
                </Group>
              </Chip.Group>
            </Group>
            <Group gap="lg" mt="sm">
              <Switch size="xs" label={t.markers} checked={options.showMarkers} onChange={(e) => set("showMarkers", e.currentTarget.checked)} />
              <Switch size="xs" label={t.labels} checked={options.showLabels} onChange={(e) => set("showLabels", e.currentTarget.checked)} />
              <Switch size="xs" label={t.rotate} checked={options.autoRotate} onChange={(e) => set("autoRotate", e.currentTarget.checked)} />
              {options.mode === "model" && data?.building.modelKind !== "unit" && (
                <Switch size="xs" label={t.ghost} checked={options.ghostModel} onChange={(e) => set("ghostModel", e.currentTarget.checked)} />
              )}
            </Group>
          </Paper>

          {siteModel && buildingId === "all" && options.mode === "model" && <Text size="xs" c="dimmed">{t.siteModelHelp}</Text>}
          {options.mode === "model" && data?.building.modelKind !== "unit" && match?.zones && (
            <Alert color="blue" icon={<IconCube size={16} />} title={t.zonesTitle}>
              <Text size="xs">{t.zonesHint}</Text>
            </Alert>
          )}
          {options.mode === "model" && data?.building.modelKind !== "unit" && match && !match.zones && data && match.unmatchedUnits.length > 0 && (
            <Alert color="yellow" icon={<IconCube size={16} />} title={t.matched(match.matched, data.units.length)}>
              <Text size="xs">{t.unmatchedHint} {match.unmatchedUnits.slice(0, 30).join(", ")}{match.unmatchedUnits.length > 30 ? " …" : ""}</Text>
            </Alert>
          )}

          <Box id="scene-box" className={styles.frame}>
            <div className={styles.layout} data-stage={stage}>
              <Box className={styles.overview} aria-hidden={stage === "interior" || showInfo} onPointerLeave={() => hoverUnit(null)}>
                {isLoading || !data ? (
                  <Center h="100%"><Loader color="#014F86" /></Center>
                ) : data.floors.length === 0 && !hasModel ? (
                  <Center h="100%"><Text c="dimmed">{t.noFloors}</Text></Center>
                ) : (
                  <BuildingScene
                    data={sceneData ?? data}
                    options={options}
                    selectedId={selectedId}
                    highlightIds={highlightIds}
                    onSelect={selectUnit}
                    onUnitHover={hoverUnit}
                    paused={stage === "interior" || showInfo}
                    onModelMatch={onModelMatch}
                    resetKey={resetKey}
                  />
                )}

                <Group gap={6} pos="absolute" top={12} left={12}>
                  <Tooltip label={t.reset}><ActionIcon variant="white" color="dark" onClick={() => setResetKey((k) => k + 1)}><IconFocus2 size={18} /></ActionIcon></Tooltip>
                  <Tooltip label="Full screen"><ActionIcon variant="white" color="dark" onClick={() => document.getElementById("scene-box")?.requestFullscreen?.()}><IconMaximize size={18} /></ActionIcon></Tooltip>
                </Group>

                <Paper pos="absolute" bottom={12} left={12} p="xs" radius="md" shadow="sm" style={{ background: "rgba(255,255,255,.92)" }}>
                  <Group gap="sm">
                    {STATUSES.map((st) => <Legend key={st} color={STATUS_COLOR[st]} label={st} square />)}
                    <Anchor component={Link} href="/dashboard/settings#status-colors" size="xs">{t.editColors}</Anchor>
                  </Group>
                  {options.showMarkers && (
                    <Group gap="sm" mt={4}>
                      <Legend color="#e03131" label={t.legendOverdue} />
                      <Legend color="#fab005" label={t.legendUnpaid} />
                      <Legend color="#fd7e14" label={t.legendMaint} />
                      <Legend color="#9c36b5" label={t.legendComplaint} />
                    </Group>
                  )}
                </Paper>
              </Box>

              {selected && (stage === "interior" || showInfo) && (
                <section className={styles.interior} aria-label={selected.unitNumber}>
                  <Group p="xs" justify="space-between" gap="xs">
                    <Text fw={700}>Floor Plan · {selected.unitNumber}</Text>
                    <Button size="compact-xs" variant="subtle" onClick={() => setUnitView("summary")}>{t.backToSummary}</Button>
                  </Group>
                  <div className={styles.viewer}>
                    <UnitInteriorPreview key={selected.id} unit={selected} lang={l}
                      modelUrl={owner?.modelKind === "unit" ? owner.modelUrl : null}
                      onInspect={showInfo ? undefined : () => setUnitView("info")} />
                  </div>
                  {!showInfo && (
                    <Button m="xs" variant="light" onClick={() => setUnitView("info")}>{t.showInfo}</Button>
                  )}
                </section>
              )}
              {summaryUnit && thumbnailPlan && (
                <aside className={styles.summary} ref={summaryRef}
                  onPointerEnter={cancelHoverDismiss} onPointerLeave={() => hoverUnit(null)}
                  onFocus={cancelHoverDismiss} onBlur={() => hoverUnit(null)}>
                  <div className={styles.summaryDetails}>
                    <UnitHoverCard unit={summaryUnit} lang={l} statusColor={STATUS_COLOR[summaryUnit.status] ?? "#868e96"} pinned={stage === "summary"} />
                  </div>
                  <button type="button" className={styles.planThumbnail} aria-label={`Floor Plan · ${summaryUnit.unitNumber}`}
                    onClick={() => selectUnit(summaryUnit.id, "interior")}>
                    <span className={styles.planDrawing}><UnitFloorPlan plan={thumbnailPlan} label={t.samplePlan} /></span>
                    <span><strong>Floor Plan</strong><small>{t.samplePlan}</small></span>
                  </button>
                  {stage === "summary" && (
                    <Button fullWidth mt="xs" variant="subtle" onClick={() => selectUnit(null)}>{t.back}</Button>
                  )}
                </aside>
              )}
              {showInfo && selected && (
                <aside ref={recordsRef} className={styles.records}>
                  <UnitPanel
                    unit={selected}
                    floorName={floorName(selected.floorId)}
                    lang={l}
                    onClose={() => setUnitView("interior")}
                    onOpenPanorama={setPanorama}
                    onCreate={(resource, unitId) => setCreate({ resource, unitId })}
                    onEditUnit={setEditUnitId}
                  />
                </aside>
              )}
            </div>
          </Box>

          {data && data.building.panoramas.length > 0 && (
            <Paper withBorder radius="md" p="md">
              <Text fw={700} mb="sm">{t.buildingTours}</Text>
              <Group gap="xs">
                {data.building.panoramas.map((p) => (
                  <Button key={p.id} variant="light" color="teal" leftSection={<IconView360 size={16} />} onClick={() => setPanorama(p)}>{p.title}</Button>
                ))}
              </Group>
            </Paper>
          )}

          {options.mode === "blocks" && data && !data.building.modelUrl && (
            <Text size="xs" c="dimmed">{t.noModel}</Text>
          )}
        </>
      )}

      <Modal opened={!!panorama} onClose={() => setPanorama(null)} title={panorama?.title} size="90%" centered>
        {panorama && <PanoramaViewer url={panorama.imageUrl} height="70vh" />}
      </Modal>

      {create && (
        <ResourceFormModal resource={create.resource} opened onClose={() => setCreate(null)} overrides={{ unitId: create.unitId }} />
      )}
      {editUnitId && editUnit.data && (
        <ResourceFormModal resource="units" opened onClose={() => setEditUnitId(null)} row={editUnit.data} />
      )}
    </Stack>
  );
}

function Stat({ label, value, color = "#014F86" }: { label: string; value: number | string; color?: string }) {
  return (
    <Paper withBorder radius="md" p="sm">
      <Text size="xs" c="dimmed" fw={600} lineClamp={1}>{label}</Text>
      <Text fw={800} size="xl" c={color}>{value}</Text>
    </Paper>
  );
}

function Legend({ color, label, square }: { color: string; label: string; square?: boolean }) {
  return (
    <Group gap={4}>
      <Box w={10} h={10} style={{ background: color, borderRadius: square ? 2 : 10 }} />
      <Text size="xs">{label}</Text>
    </Group>
  );
}

