"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { IconMinimize, IconCalendarPlus, IconUserPlus } from "@tabler/icons-react";
import {
  Alert, Anchor, Box, Button, Center, Group, Loader, MultiSelect, Paper, Select, SegmentedControl,
  Slider, Stack, Switch, Text, TextInput, Tooltip, ActionIcon,
} from "@mantine/core";
import { IconBuildingSkyscraper, IconFocus2, IconLayoutGrid, IconMaximize, IconSearch, IconView360, IconInfoCircle, IconCube } from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useResourceItem } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import visualStyles from "./property-visual.module.css";
import { ResourceFormModal } from "@/components/crud/resource-form-modal";
import { UnitExploreCard } from "@/components/three/unit-explore-card";
import { UnitExplorer } from "@/components/three/unit-explorer";
import { unitDetailModelUrl } from "@/components/three/apartment-model";
import styles from "@/components/three/unit-inspection.module.css";
import { UnitPanel } from "@/components/three/unit-panel";
import { useStatusColors } from "@/components/three/status-colors";
import { STATUS_COLORS, type Panorama, type SceneData } from "@/components/three/types";
import type { ModelMatch, SceneOptions } from "@/components/three/building-scene";
import { hasSceneModels } from "@/components/three/scene-layout";

import { RESIDENCE_MODEL, useBuildingModel } from "@/components/three/use-building-model";

// WebGL only runs in the browser
const BuildingScene = dynamic(() => import("@/components/three/building-scene"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="apex" /></Center>,
});
const PanoramaViewer = dynamic(() => import("@/components/three/panorama-viewer"), { ssr: false });

const STATUSES = Object.keys(STATUS_COLORS);

const T = {
  en: {
    title: "3D Building View",
    subtitle: "Hover or tap a unit to explore its floor plan.",
    showInfo: "Unit information",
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
    authoredUnmatchedHint: "These saved units have no matching tower, floor and unit number in the model.",
    zonesTitle: "Unit zones on the model",
    zonesHint: "Rooms without matching model objects use their saved unit layouts. Hover or tap a room to explore it, or adjust its position in the Layout Editor.",
    individualModels: "Individual building models", siteModel: "Site 3D model",
    siteModelHelp: "One model contains all towers. Units are assigned to separate tower areas; adjust each area in the Layout Editor.",
    noModel: "No 3D model uploaded. Upload a .glb file in the Layout Editor.",
  },
  mm: {
    title: "3D အဆောက်အအုံ မြင်ကွင်း",
    subtitle: "ကြမ်းခင်းပုံကို ကြည့်ဖို့ အခန်းပေါ် မောက်စ်တင်ပါ သို့မဟုတ် နှိပ်ပါ။",
    showInfo: "အခန်းအချက်အလက်",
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
    authoredUnmatchedHint: "ဒီအခန်းတွေကို model ထဲက တိုက်၊ အထပ်၊ အခန်းနံပါတ်နဲ့ ချိတ်ဆက်လို့ မရသေးပါ။",
    zonesTitle: "3D မော်ဒယ်ပေါ်ရှိ အခန်းအကွက်များ",
    zonesHint: "Model ထဲက object နဲ့ မကိုက်တဲ့ အခန်းတွေကို သိမ်းထားတဲ့ အခန်း layout နဲ့ ပြထားပါတယ်။ အခန်းပေါ် မောက်စ်တင်ပါ သို့မဟုတ် နှိပ်ပါ။ အခန်းနေရာကို Layout Editor မှာ ချိန်ညှိနိုင်ပါတယ်။",
    individualModels: "အဆောက်အအုံအလိုက် 3D model", siteModel: "Site ၏ 3D model",
    siteModelHelp: "Model တစ်ခုတည်းထဲမှာ tower အားလုံးကိုပြပြီး unit များကို tower အလိုက် ခွဲပြပါသည်။ နေရာတစ်ခုစီကို Layout ပြင်ရန်တွင် ချိန်ညှိနိုင်ပါသည်။",
    noModel: "3D model မတင်ရသေးပါ။ Layout ပြင်ရန် စာမျက်နှာတွင် .glb ဖိုင် တင်ပါ။",
  },
};

export default function ThreeDViewPage() {
  return (
    <Suspense fallback={<Center py={120}><Loader color="apex" /></Center>}>
      <ThreeDView />
    </Suspense>
  );
}

function ThreeDView() {
  const { lang } = useTranslation();
  const l = lang === "mm" ? "mm" : "en";
  const t = T[l];
  const client = useQueryClient();
  const [booking, setBooking] = useState<{ id: string; unitNumber: string } | null>(null);
  const reserve = useMutation({
    mutationFn: (id: string) => api(`/api/units/${encodeURIComponent(id)}/reserve`, { method: "POST" }),
    onSuccess: () => notifications.show({ color: "green", message: l === "mm" ? "အခန်းကြိုတင်ယူပြီးပါပြီ" : "Unit reserved" }),
    onError: (error: Error) => notifications.show({ color: "red", message: error.message }),
    onSettled: async () => {
      await client.invalidateQueries();
      setBooking(null);
    },
  });
  const [nativeFull, setNativeFull] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const sync = () => setNativeFull(document.fullscreenElement?.id === "scene-box");
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setExpanded(false); };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const full = nativeFull || expanded;
  const exitViewer = async () => {
    setExpanded(false);
    if (document.fullscreenElement?.id === "scene-box") await document.exitFullscreen();
  };
  const toggleViewer = async () => {
    if (full) return exitViewer();
    const frame = document.getElementById("scene-box");
    if (!frame?.requestFullscreen) return setExpanded(true);
    try { await frame.requestFullscreen(); } catch { setExpanded(true); }
  };
  const fullLabel = l === "mm" ? (full ? "မျက်နှာပြင်အပြည့်မှ ထွက်ရန်" : "မျက်နှာပြင်အပြည့်") : (full ? "Exit full screen" : "Full screen");
  const fullscreenButton = (
    <Tooltip label={fullLabel} withinPortal={false}>
      <ActionIcon variant="white" color="dark" aria-label={fullLabel} onClick={toggleViewer}>
        {full ? <IconMinimize size={18} /> : <IconMaximize size={18} />}
      </ActionIcon>
    </Tooltip>
  );
  const { colors: STATUS_COLOR } = useStatusColors();
  const router = useRouter();
  const params = useSearchParams();
  const site = useQuery({
    queryKey: ["scene", "all-buildings", "summary"],
    queryFn: () => api<SceneData>("/api/buildings/all/scene?view=summary"),
  });
  const requestedBuilding = params.get("building");
  const buildingId = site.data?.buildings?.find((b) => b.id === requestedBuilding)?.id ?? "all";
  const tower = useQuery({
    queryKey: ["scene", buildingId, "summary"],
    queryFn: () => api<SceneData>(`/api/buildings/${buildingId}/scene?view=summary`),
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
    appearance: "daylight",
    floorFilter: null,
    explode: 0,
    visibleStatuses: STATUSES,
    showMarkers: true,
    showLabels: true,
    showHoverUnitNumber: false,
    autoRotate: false,
    ghostModel: true,
    showStatusGlazing: true,
  });
  const set = <K extends keyof SceneOptions>(k: K, v: SceneOptions[K]) => setOptions((o) => ({ ...o, [k]: v }));
  const [siteModelId, setSiteModelId] = useState<string | null>(null);
  const { sceneData, residenceDusk, siteModels, siteModel, hasResidenceModel } = useBuildingModel(data, options.mode, siteModelId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const hoverUnit = useCallback((id: string | null) => {
    if (id) setHoveredId(id);
  }, []);
  const selectUnit = useCallback((id: string | null) => {
    setPinnedId(id);
    setHoveredId(null);
    setSelectedId(null);
    setPhotoOpen(false);
    setShowInfo(false);
  }, []);
  const exploreUnit = (id: string) => {
    selectUnit(null);
    setSelectedId(id);
  };
  const [search, setSearch] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [panorama, setPanorama] = useState<Panorama | null>(null);
  const [create, setCreate] = useState<{ resource: "maintenance-requests" | "invoices" | "residents"; unitId: string } | null>(null);
  const [editUnitId, setEditUnitId] = useState<string | null>(null);
  const editUnit = useResourceItem("units", editUnitId ?? undefined);
  const [match, setMatch] = useState<ModelMatch | null>(null);
  const onModelMatch = useCallback((m: ModelMatch) => setMatch(m), []);
  const modelFloors = options.mode === "model" ? match?.modelFloors ?? [] : [];
  const modeledBuildings = new Set(modelFloors.map((floor) => floor.buildingId));
  const displayedFloors = [...modelFloors, ...(data?.floors ?? []).filter((floor) => (
    !modeledBuildings.has(floor.buildingId ?? data?.building.id)
  ))];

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
  const hasModel = hasSceneModels(sceneData);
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

  const searchHit = highlightIds?.size === 1 ? Array.from(highlightIds)[0] : null;

  const target = data?.units.find((u) => u.id === selectedId);
  const towerId = target?.buildingId ?? data?.building.id;
  const detail = useQuery({
    queryKey: ["scene", towerId, "detail", target?.id],
    enabled: !!target && !!towerId,
    queryFn: async () => {
      const result = await api<SceneData>(`/api/buildings/${towerId}/scene?unit=${encodeURIComponent(target!.id)}`);
      const unit = result.units.find(u => u.id === target!.id);
      if (!unit) throw new Error("Unit not found");
      return unit;
    },
  });
  const selected = target && detail.data ? { ...target, ...detail.data } : null;
  const preview = data?.units.find((u) => u.id === (pinnedId ?? hoveredId) &&
    (!options.floorFilter || u.floorId === options.floorFilter) && options.visibleStatuses.includes(u.status));
  const stage = !selected ? "building" : photoOpen ? "photo" : "plan";
  const owner = data?.building.id === "all" ? data.buildings?.find((b) => b.id === selected?.buildingId) : data?.building;
  const selectedFloor = selected?.floorId ? data?.floors.find((f) => f.id === selected.floorId) : undefined;
  const unitModelUrl = unitDetailModelUrl(selected?.interiorModelUrl, selectedFloor?.level, owner?.modelKind === "unit" ? owner.modelUrl : null);
  const floorName = (id: string | null) => data?.floors.find((f) => f.id === id)?.name ?? "-";
  const buildingOptions = site.data?.buildings?.map(({ id, name }) => ({ value: id, label: name })) ?? [];

  return (
    <Stack gap="lg" className={visualStyles.page} lang={l === "mm" ? "my" : "en"}>
      <PageHeading
        breadcrumb={<VisitorBreadcrumb items={[{ label: l === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />} title={t.title} subtitle={t.subtitle}
        action={
          <Group className={visualStyles.toolbar} justify="flex-end" gap="sm">
            <Button data-page-action="edit" component={Link} href={`/dashboard/3d-view/editor${buildingId && buildingId !== "all" ? `?building=${buildingId}` : ""}`} variant="filled" color="apex" leftSection={<IconLayoutGrid size={16} />}>{t.editor}</Button>
            <Button component={Link} href="/dashboard/3d-view/tours" variant="filled" color="apex" leftSection={<IconView360 size={16} />}>{t.tours}</Button>
          </Group>
        }
      />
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
          <SectionCard
            title={null}
            ariaLabel={l === "mm" ? "မြင်ကွင်း ဆက်တင်များ" : "View settings"}
            bodyClassName={visualStyles.settingsBody}
          >
            <div className={visualStyles.filters}>
            <div className={visualStyles.primaryControls}>
              <Select
                className={visualStyles.control} label={t.building}
                leftSection={<IconBuildingSkyscraper size={16} />}
                placeholder={t.building}
                data={[{ value: "all", label: buildingOptions.length === 2 ? t.bothTowers : t.allBuildings }, ...buildingOptions]}
                value={buildingId}
                onChange={(v) => v && router.replace(`/dashboard/3d-view?building=${v}`)}
                allowDeselect={false}
              />
              <div className={visualStyles.modeControl}>
              <Text className={visualStyles.fieldLabel}>{l === "mm" ? "မြင်ကွင်းပုံစံ" : "View mode"}</Text>
              <SegmentedControl
                aria-label={l === "mm" ? "မြင်ကွင်းပုံစံ" : "View mode"}
                value={options.mode}
                onChange={(v) => setOptions((previous) => ({
                  ...previous,
                  mode: v as SceneOptions["mode"],
                  floorFilter: previous.floorFilter?.startsWith("model-floor:") ? null : previous.floorFilter,
                }))}
                data={[
                  { label: t.blocks, value: "blocks" },
                  { label: t.model, value: "model", disabled: !hasModel },
                ]}
                color="apex"
              />
              </div>
              {buildingId === "all" && options.mode === "model" && siteModels.length > 0 && (
                <Select className={visualStyles.modelControl} size="sm" label={t.siteModel}
                  data={[
                    { value: "individual", label: t.individualModels },
                    ...(hasResidenceModel ? [{ value: RESIDENCE_MODEL.id, label: RESIDENCE_MODEL.modelFileName }] : []),
                    ...siteModels.map((b) => ({ value: b.id, label: b.modelFileName + " (" + b.name + ")" })),
                  ]}
                  value={siteModel?.id ?? "individual"} onChange={(value) => {
                    setMatch(null);
                    set("floorFilter", null);
                    setSiteModelId(value);
                  }} allowDeselect={false} />
              )}
              <Select
                className={visualStyles.control}
                size="sm"
                label={t.floor}
                data={[{ value: "", label: t.allFloors }, ...displayedFloors.map((f) => ({ value: f.id, label: buildingId === "all" && f.buildingName ? `${f.buildingName} · ${f.name}` : f.name }))]}
                value={options.floorFilter ?? ""}
                onChange={(v) => set("floorFilter", v || null)}
                allowDeselect={false}
              />
              <Box className={visualStyles.spacingControl}>
                <Text className={visualStyles.spacingLabel}>{t.explode}</Text>
                <Slider aria-label={t.explode} min={0} max={2} step={0.05} value={options.explode} onChange={(v) => set("explode", v)} label={null} color="apex" />
              </Box>
              <TextInput className={visualStyles.searchControl} size="sm" label={l === "mm" ? "ရှာဖွေရန်" : "Search"} aria-label={t.search} leftSection={<IconSearch size={14} />} placeholder={t.search} value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing && searchHit) selectUnit(searchHit);
                }} />
              <MultiSelect className={visualStyles.statusControl} size="sm" label={l === "mm" ? "အခန်းအခြေအနေ" : "Unit status"}
                placeholder={l === "mm" ? "အခြေအနေ ရွေးပါ" : "Select statuses"}
                data={STATUSES} value={options.visibleStatuses} onChange={(v) => set("visibleStatuses", v)}
                style={Object.fromEntries(options.visibleStatuses.map((status, index) => [`--status-color-${index + 1}`, STATUS_COLOR[status] ?? "#adb5bd"])) as CSSProperties}
                renderOption={({ option }) => <Group gap="xs"><span className={visualStyles.statusDot}
                  style={{ background: STATUS_COLOR[option.value] }} />{option.label}</Group>} />
            </div>
            <Group className={visualStyles.switchControls} gap="lg">
              <Switch size="xs" color="apex" label={t.markers} checked={options.showMarkers} onChange={(e) => set("showMarkers", e.currentTarget.checked)} />
              <Switch size="xs" color="apex" label={t.labels} checked={options.showLabels} onChange={(e) => set("showLabels", e.currentTarget.checked)} />
              <Switch size="xs" color="apex" label={t.rotate} checked={options.autoRotate} onChange={(e) => set("autoRotate", e.currentTarget.checked)} />
              <Switch size="xs" color="apex" label={t.ghost} checked={options.ghostModel} onChange={(e) => set("ghostModel", e.currentTarget.checked)} />
            </Group>
            </div>
          </SectionCard>

          {siteModel && siteModel.id !== RESIDENCE_MODEL.id && buildingId === "all" && options.mode === "model" && <Text size="xs" c="dimmed">{t.siteModelHelp}</Text>}
          {options.mode === "model" && data?.building.modelKind !== "unit" && match?.zones && (
            <Alert color="blue" icon={<IconCube size={16} />} title={t.zonesTitle}>
              <Text size="xs">{t.zonesHint}</Text>
            </Alert>
          )}
          {options.mode === "model" && data?.building.modelKind !== "unit" && match && !match.zones && data && match.unmatchedUnits.length > 0 && (
            <Alert color="yellow" icon={<IconCube size={16} />} title={t.matched(match.matched, data.units.length)}>
              <Text size="xs">{match.authoredLayout ? t.authoredUnmatchedHint : t.unmatchedHint} {match.unmatchedUnits.slice(0, 30).join(", ")}{match.unmatchedUnits.length > 30 ? " …" : ""}</Text>
            </Alert>
          )}

          <Box id="scene-box" className={styles.frame} data-expanded={expanded}>
            <div className={styles.layout} data-stage={stage} data-dusk={residenceDusk} onPointerLeave={(event) => {
              if (!event.currentTarget.contains(document.activeElement)) setHoveredId(null);
            }}>
              {target && !selected ? (
                <Center h="100%"><Group>
                  {detail.isError ? <Button onClick={() => detail.refetch()}>{l === "mm" ? "ပြန်စမ်းရန်" : "Retry"}</Button> : <Loader />}
                  <Button variant="default" onClick={() => selectUnit(null)}>{l === "mm" ? "ပြန်သွားရန်" : "Back"}</Button>
                </Group></Center>
              ) : selected ? (
                <UnitExplorer key={selected.id} unit={selected} lang={l}
                  modelUrl={unitModelUrl} floor={selectedFloor?.level}
                  photoOpen={photoOpen} onPhoto={() => setPhotoOpen(true)}
                  onBackToPlan={() => setPhotoOpen(false)} onBackToTower={() => selectUnit(null)}
                  fullscreenButton={fullscreenButton}
                  onShowInfo={async () => { await exitViewer(); setShowInfo(true); }}
                  unitActions={selected.status === "Available" && <>
                    <Button size="xs" color="apex" leftSection={<IconCalendarPlus size={15} />}
                      onClick={async () => { await exitViewer(); setBooking({ id: selected.id, unitNumber: selected.unitNumber }); }}>
                      {l === "mm" ? "ကြိုတင်ယူရန်" : "Booking"}
                    </Button>
                    <Button size="xs" className={styles.secondaryButton} leftSection={<IconUserPlus size={15} />}
                      onClick={async () => { await exitViewer(); setCreate({ resource: "residents", unitId: selected.id }); }}>
                      {l === "mm" ? "နေထိုင်သူ စာရင်းသွင်းရန်" : "Register Resident"}
                    </Button>
                  </>} />
              ) : <Box className={styles.overview}>
                {isLoading || !data ? (
                  <Center h="100%"><Loader color="apex" /></Center>
                ) : data.floors.length === 0 && !hasModel ? (
                  <Center h="100%"><Text c="dimmed">{t.noFloors}</Text></Center>
                ) : (
                  <BuildingScene
                    residenceDusk={residenceDusk}
                    data={sceneData ?? data}
                    options={options}
                    selectedId={pinnedId}
                    highlightIds={highlightIds}
                    onSelect={selectUnit}
                    onUnitHover={hoverUnit}
                    onModelMatch={onModelMatch}
                    resetKey={resetKey}
                  />
                )}

                <Group gap={6} pos="absolute" top={12} left={12}>
                  <Tooltip label={t.reset}><ActionIcon variant="white" color="dark" onClick={() => setResetKey((k) => k + 1)}><IconFocus2 size={18} /></ActionIcon></Tooltip>
                  {fullscreenButton}
                </Group>

                <Paper pos="absolute" bottom={12} left={12} p="xs" radius="md" shadow="sm" style={{ background: "rgba(255,255,255,.92)" }}>
                  <Group gap="sm">
                    {STATUSES.map((st) => <Legend key={st} color={STATUS_COLOR[st]} label={st} square />)}
                    <Anchor component={Link} href="/dashboard/settings#status-colors" size="xs" className={visualStyles.colorLink}>{t.editColors}</Anchor>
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
              </Box>}
              {!target && preview && (
                <UnitExploreCard className={styles.exploreCard} unit={preview} lang={l} statusColor={STATUS_COLOR[preview.status] ?? "#868e96"}
                  onExplore={() => exploreUnit(preview.id)} onClose={() => selectUnit(null)} />
              )}
            </div>
          </Box>

          {data && data.building.panoramas.length > 0 && (
            <SectionCard title={t.buildingTours} icon={<IconView360 size={18} />} iconTone="pink" variant="detail">
              <Group gap="xs">
                {data.building.panoramas.map((p) => (
                  <Button key={p.id} variant="light" color="teal" leftSection={<IconView360 size={16} />} onClick={() => setPanorama(p)}>{p.title}</Button>
                ))}
              </Group>
            </SectionCard>
          )}

          {options.mode === "blocks" && data && !data.building.modelUrl && (
            <Text size="xs" c="dimmed">{t.noModel}</Text>
          )}
        </>
      )}

      <AdminModal opened={showInfo && !!selected} onClose={() => setShowInfo(false)} title={t.showInfo} lang={l === "mm" ? "my" : "en"} size="lg">
        {selected && <Box h="65vh">
          <UnitPanel unit={selected} floorName={floorName(selected.floorId)} lang={l}
            onClose={() => setShowInfo(false)} onOpenPanorama={setPanorama}
            onCreate={(resource, unitId) => setCreate({ resource, unitId })} onEditUnit={setEditUnitId} />
        </Box>}
      </AdminModal>
      <AdminModal opened={!!panorama} onClose={() => setPanorama(null)} title={panorama?.title ?? t.buildingTours} lang={l === "mm" ? "my" : "en"} size="90%">
        {panorama && <PanoramaViewer url={panorama.imageUrl} height="70vh" />}
      </AdminModal>

      {booking && (
        <AdminModal opened onClose={() => setBooking(null)} closeDisabled={reserve.isPending}
          title={l === "mm" ? "အခန်းကြိုတင်ယူရန်" : "Confirm booking"} lang={l === "mm" ? "my" : "en"}>
          <Stack p="md">
            <Text>{l === "mm" ? `အခန်း ${booking.unitNumber} ကို Reserved အဖြစ် သတ်မှတ်မလား။` : `Mark unit ${booking.unitNumber} as Reserved?`}</Text>
            <Group justify="flex-end">
              <Button variant="default" disabled={reserve.isPending} onClick={() => setBooking(null)}>{l === "mm" ? "မလုပ်တော့ပါ" : "Cancel"}</Button>
              <Button data-page-action="edit" color="apex" loading={reserve.isPending} onClick={() => reserve.mutate(booking.id)}>{l === "mm" ? "အတည်ပြုရန်" : "Confirm booking"}</Button>
            </Group>
          </Stack>
        </AdminModal>
      )}
      {create && (
        <ResourceFormModal resource={create.resource} opened onClose={() => setCreate(null)} overrides={{ unitId: create.unitId }} />
      )}
      {editUnitId && editUnit.data && (
        <ResourceFormModal resource="units" opened onClose={() => setEditUnitId(null)} row={editUnit.data} />
      )}
    </Stack>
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

