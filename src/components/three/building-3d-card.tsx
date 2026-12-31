"use client";

import panelStyles from "@/components/dashboard/dashboard-panel.module.css";
import { useEffect, useMemo, useState } from "react";
import { BuildingPreview } from "./building-preview";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Center, Grid, Group, Loader, Paper, Progress, SegmentedControl, Select, Stack, Text, Title } from "@mantine/core";
import { useIntersection } from "@mantine/hooks";
import { IconBuildingSkyscraper, IconCube } from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { hasSceneModels } from "./scene-layout";
import { useTranslation } from "@/hooks/useTranslation";
import { type SceneData } from "./types";
import { useStatusColors } from "./status-colors";
import type { SceneOptions } from "./building-scene";
import { useBuildingModel } from "./use-building-model";

const viewPath = "/dashboard/3d-view";

const T = {
  en: {
    title: "3D building overview", subtitle: "Select a unit to open it in the 3D view.",
    bothTowers: "Both towers", allBuildings: "All buildings", retry: "Retry loading 3D view",
    open: "Expand view", blocks: "Blocks", model: "3D Model", units: "Units", floors: "Floors", occupancy: "Occupancy",
    noBuildings: "No buildings yet.", noFloors: "This building has no floors yet.",
  },
  mm: {
    title: "3D အဆောက်အအုံ အကျဉ်းချုပ်", subtitle: "အခန်းအခြေအနေကို တစ်ချက်တည်း ကြည့်ပါ — အခန်းကို နှိပ်ရင် 3D View မှာ ဖွင့်ပါမယ်",
    bothTowers: "တာဝါနှစ်လုံးလုံး", allBuildings: "အဆောက်အအုံအားလုံး", retry: "3D မြင်ကွင်း ပြန်ဖွင့်ရန်",
    open: "3D View ဖွင့်ရန်", blocks: "အတုံးပုံစံ", model: "3D Model", units: "အခန်းများ", floors: "အထပ်များ", occupancy: "နေထိုင်မှုနှုန်း",
    noBuildings: "အဆောက်အအုံ မရှိသေးပါ။", noFloors: "ဤအဆောက်အအုံတွင် အထပ်များ မရှိသေးပါ။",
  },
};

/** Dashboard 3D preview of the site or a selected tower, loaded when the card comes into view. */
export function Building3DCard({ initialBuilding = "" }: { initialBuilding?: string }) {
  const { lang } = useTranslation();
  const t = T[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const { colors } = useStatusColors();
  const [picked, setPicked] = useState(initialBuilding || "all");

  // Don't fetch or start WebGL until the card is on screen
  const { ref, entry } = useIntersection({ rootMargin: "200px" });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (entry?.isIntersecting) setVisible(true);
  }, [entry?.isIntersecting]);

  const site = useQuery({
    queryKey: ["scene", "all-buildings", "summary"],
    queryFn: () => api<SceneData>("/api/buildings/all/scene?view=summary"),
    enabled: visible,
  });
  const buildings = site.data?.buildings ?? [];
  const buildingId = buildings.some((b) => b.id === picked) ? picked : "all";
  const tower = useQuery({
    queryKey: ["scene", buildingId, "summary"],
    queryFn: () => api<SceneData>(`/api/buildings/${buildingId}/scene?view=summary`),
    enabled: visible && buildingId !== "all",
  });

  const { data, isLoading, isError, refetch } = buildingId === "all" ? site : tower;
  const hasModel = hasSceneModels(data);
  const [preferredMode, setPreferredMode] = useState<SceneOptions["mode"]>("model");
  const mode = hasModel ? preferredMode : "blocks";
  const { sceneData, residenceDusk } = useBuildingModel(data, mode);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const u of data?.units ?? []) c[u.status] = (c[u.status] ?? 0) + 1;
    return c;
  }, [data]);
  const total = data?.units.length ?? 0;
  const occupied = counts.Occupied ?? 0;
  const occupancyByTower = useMemo(() => {
    if (!data) return [];
    const rows = (data.buildings ?? [data.building]).map(({ id, name }) => ({ id, name, occupied: 0, units: 0 }));
    const byId = new Map(rows.map(row => [row.id, row]));
    for (const unit of data.units) {
      const row = byId.get(unit.buildingId ?? data.building.id);
      if (!row) continue;
      row.units++;
      if (unit.status === "Occupied") row.occupied++;
    }
    return rows;
  }, [data]);
  const buildingQuery = buildingId === "all" ? "" : `building=${encodeURIComponent(buildingId)}`;
  const href = buildingQuery ? `${viewPath}?${buildingQuery}` : viewPath;

  return (
    <Paper ref={ref} radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden" }}>
      <Group justify="space-between" p="lg" pb="sm" gap="sm">
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Group gap={9}>
            <IconCube size={18} color="var(--apex-red)" aria-hidden />
            <Title order={3} className="dashboard-heading">{t.title}</Title>
          </Group>
          <Text size="xs" c="dimmed" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Group gap="xs">
          <Select
            size="xs"
            styles={{ input: { height: 38 } }}
            placeholder={t.allBuildings}
            w={200}
            leftSection={<IconBuildingSkyscraper size={14} />}
            data={[{ value: "all", label: buildings.length === 2 ? t.bothTowers : t.allBuildings }, ...buildings.map(({ id, name }) => ({ value: id, label: name }))]}
            value={buildingId}
            onChange={(id) => {
              if (id && id !== buildingId) {
                setPicked(id);
                setPreferredMode("model");
              }
            }}
            allowDeselect={false}
          />
          <Button component={Link} href={href} variant="light" size="xs" h={38} color="apex" radius="md">
            <span style={{ color: "var(--ayer-accent)" }}>{t.open}</span>
          </Button>
        </Group>
      </Group>

      {isError && !data ? (
        <Center h={200}><Button variant="light" onClick={() => void refetch()}>{t.retry}</Button></Center>
      ) : site.isSuccess && buildings.length === 0 ? (
        <Center h={200}><Text c="dimmed" size="sm">{t.noBuildings}</Text></Center>
      ) : (
        <Grid gutter={0}>
          <Grid.Col span={{ base: 12, md: 6 }} miw={0}>
            <Box h={{ base: 360, md: 440 }} pos="relative">
                {!visible || !sceneData || isLoading ? (
                  <Center h="100%"><Loader color="apex" /></Center>
                ) : sceneData.floors.length === 0 && !(mode === "model" && sceneData.building.modelKind === "building") ? (
                  <Center h="100%"><Text c="dimmed" size="sm">{t.noFloors}</Text></Center>
                ) : (
                  <BuildingPreview data={sceneData} mode={mode} residenceDusk={residenceDusk}
                    onSelect={id => {
                      if (!id) return;
                      const query = new URLSearchParams(buildingQuery);
                      query.set("unit", id);
                      router.push(`${viewPath}?${query}`);
                    }}
                  >
                    {hasModel && (
                      <SegmentedControl pos="absolute" top={10} left={10} size="xs"
                        value={mode} onChange={(v) => setPreferredMode(v === "model" ? "model" : "blocks")}
                        data={[{ value: "blocks", label: t.blocks }, { value: "model", label: t.model }]}
                        color="apex"
                      />
                    )}
                  </BuildingPreview>
                )}
            </Box>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }} miw={0}>
            <Stack gap="md" p="lg" h="100%" justify="center">
              {occupancyByTower.map(row => (
                <div key={row.id} data-tower-occupancy>
                  <b>{row.name}</b>
                  <span>{lang === "mm" ? `${row.units} ခန်းမှ ${row.occupied} ခန်း နေထိုင်သည်` : `${row.occupied} occupied / ${row.units} units`}</span>
                  <strong>{row.units ? (row.occupied / row.units * 100).toFixed(1) + "%" : "—"}</strong>
                </div>
              ))}
              <Group grow>
                <Stat label={t.units} value={total} />
                <Stat label={t.floors} value={data?.floors.length ?? 0} />
              </Group>
              <Stack gap={4}>
                <Group justify="space-between">
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">{t.occupancy}</Text>
                  <Text size="sm" fw={800}>{total ? Math.round((occupied / total) * 100) : 0}%</Text>
                </Group>
                <Progress.Root size="md" radius="xl">
                  {Object.entries(colors).map(([st, color]) =>
                    counts[st] ? <Progress.Section key={st} value={(counts[st] / total) * 100} color={color} /> : null
                  )}
                </Progress.Root>
              </Stack>
              <Stack gap={6}>
                {Object.entries(colors).map(([st, color]) => (
                  <Group key={st} justify="space-between">
                    <Group gap="xs">
                      <Box w={10} h={10} style={{ borderRadius: 2, backgroundColor: color }} />
                      <Text size="xs" fw={600}>{st}</Text>
                    </Group>
                    <Text size="xs" fw={800}>{counts[st] ?? 0}</Text>
                  </Group>
                ))}
              </Stack>
            </Stack>
          </Grid.Col>
        </Grid>
      )}
    </Paper>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Paper withBorder radius="md" p="xs" ta="center">
      <Text className="dashboard-chart-value" c="apex">{value}</Text>
      <Text size="xs" c="dimmed" fw={600}>{label}</Text>
    </Paper>
  );
}
