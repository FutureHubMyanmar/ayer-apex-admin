"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Center, Grid, Group, Loader, Paper, Progress, SegmentedControl, Select, Stack, Text, Title } from "@mantine/core";
import { useIntersection } from "@mantine/hooks";
import { IconBuildingSkyscraper, IconCube } from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useResourceOptions } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import { STATUS_COLORS, type SceneData } from "./types";
import { useStatusColors } from "./status-colors";
import type { SceneOptions } from "./building-scene";

const BuildingScene = dynamic(() => import("./building-scene"), {
  ssr: false,
  loading: () => <Center h="100%"><Loader color="#014F86" /></Center>,
});

const T = {
  en: {
    title: "3D Building Overview", subtitle: "Unit status at a glance — click a unit to open it in the 3D View",
    open: "Open 3D View", blocks: "Blocks", model: "3D Model", units: "Units", floors: "Floors", occupancy: "Occupancy",
    noBuildings: "No buildings yet.", noFloors: "This building has no floors yet.",
  },
  mm: {
    title: "3D အဆောက်အအုံ အကျဉ်းချုပ်", subtitle: "အခန်းအခြေအနေကို တစ်ချက်တည်း ကြည့်ပါ — အခန်းကို နှိပ်ရင် 3D View မှာ ဖွင့်ပါမယ်",
    open: "3D View ဖွင့်ရန်", blocks: "အတုံးပုံစံ", model: "3D Model", units: "အခန်းများ", floors: "အထပ်များ", occupancy: "နေထိုင်မှုနှုန်း",
    noBuildings: "အဆောက်အအုံ မရှိသေးပါ။", noFloors: "ဤအဆောက်အအုံတွင် အထပ်များ မရှိသေးပါ။",
  },
};

/** Dashboard card: small auto-rotating 3D view of one building, loaded only once scrolled into view. */
export function Building3DCard() {
  const { lang } = useTranslation();
  const t = T[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const { colors } = useStatusColors();
  const buildings = useResourceOptions("buildings");
  const [picked, setPicked] = useState<string | null>(null);
  const buildingId = picked ?? buildings[0]?.value ?? null;

  // Don't fetch or start WebGL until the card is on screen
  const { ref, entry } = useIntersection({ rootMargin: "200px" });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (entry?.isIntersecting) setVisible(true);
  }, [entry?.isIntersecting]);

  const { data, isLoading } = useQuery({
    queryKey: ["scene", buildingId],
    queryFn: () => api<SceneData>(`/api/buildings/${buildingId}/scene`),
    enabled: !!buildingId && visible,
  });

  // Blocks by default: an uploaded .glb can be large, so loading it is opt-in here
  const [mode, setMode] = useState<"blocks" | "model">("blocks");
  useEffect(() => setMode("blocks"), [buildingId]);
  const options = useMemo<SceneOptions>(
    () => ({
      mode,
      floorFilter: null,
      explode: 0.15,
      visibleStatuses: Object.keys(STATUS_COLORS),
      showMarkers: false,
      showLabels: false,
      autoRotate: true,
      ghostModel: true,
    }),
    [mode]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const u of data?.units ?? []) c[u.status] = (c[u.status] ?? 0) + 1;
    return c;
  }, [data]);
  const total = data?.units.length ?? 0;
  const occupied = counts.Occupied ?? 0;
  const href = `/dashboard/3d-view${buildingId ? `?building=${buildingId}` : ""}`;

  return (
    <Paper ref={ref} radius="md" style={{ border: "2px solid #dee2e6", overflow: "hidden", boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)" }}>
      <Group justify="space-between" p="lg" pb="sm" gap="sm">
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Title order={3} c="#014F86">{t.title}</Title>
          <Text size="xs" c="dimmed" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Group gap="xs">
          <Select
            size="xs"
            w={200}
            leftSection={<IconBuildingSkyscraper size={14} />}
            data={buildings}
            value={buildingId}
            onChange={(v) => v && setPicked(v)}
            allowDeselect={false}
          />
          <Button component={Link} href={href} variant="light" size="xs" color="blue" radius="md" leftSection={<IconCube size={14} />}>
            {t.open}
          </Button>
        </Group>
      </Group>

      {buildings.length === 0 ? (
        <Center h={200}><Text c="dimmed" size="sm">{t.noBuildings}</Text></Center>
      ) : (
        <Grid gutter={0}>
          <Grid.Col span={{ base: 12, md: 8 }} miw={0}>
            <Box h={360} pos="relative" bg="#eef3f8">
              {!data || isLoading ? (
                <Center h="100%"><Loader color="#014F86" /></Center>
              ) : data.floors.length === 0 ? (
                <Center h="100%"><Text c="dimmed" size="sm">{t.noFloors}</Text></Center>
              ) : (
                <BuildingScene
                  data={data}
                  options={options}
                  selectedId={null}
                  highlightIds={null}
                  onSelect={(id) => id && router.push(`/dashboard/3d-view?building=${buildingId}&unit=${id}`)}
                  resetKey={0}
                />
              )}
              {data?.building.modelUrl && (
                <SegmentedControl
                  pos="absolute"
                  top={10}
                  left={10}
                  size="xs"
                  value={mode}
                  onChange={(v) => setMode(v as "blocks" | "model")}
                  data={[{ value: "blocks", label: t.blocks }, { value: "model", label: t.model }]}
                  color="#014F86"
                />
              )}
            </Box>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 4 }} miw={0}>
            <Stack gap="md" p="lg" h="100%" justify="center">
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
      <Text size="xl" fw={800} c="#014F86" lh={1.2}>{value}</Text>
      <Text size="xs" c="dimmed" fw={600}>{label}</Text>
    </Paper>
  );
}
