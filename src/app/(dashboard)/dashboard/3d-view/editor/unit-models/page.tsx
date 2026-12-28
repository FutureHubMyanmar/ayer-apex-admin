"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Anchor, Button, Center, Checkbox, FileInput, Group, Loader, Paper, Select, SimpleGrid,
  Stack, Table, Text, TextInput, Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconSearch, IconUpload } from "@tabler/icons-react";
import { standardApartmentModel } from "@/components/three/apartment-model";
import { isPenthouse } from "@/components/three/penthouse-plan";
import { residencePlan } from "@/components/three/residence-plan";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { useResourceOptions } from "@/lib/client/use-resource";

const PATH = "/dashboard/3d-view/editor/unit-models";
const ENDPOINT = "/api/unit-interior-models";
const copy = {
  en: {
    title: "Apartment GLBs", back: "Layout Editor", building: "Building",
    upload: "Upload apartment GLB", uploadPlaceholder: "Choose a .glb file", uploadHelp: "Up to 200 MB with textures embedded.",
    model: "GLB to assign", modelPlaceholder: "Choose an uploaded GLB", noModels: "Upload a GLB to add it to the library.",
    units: "Units", unit: "Unit", floor: "Floor", allFloors: "All floors", type: "Unit type", current: "Current model",
    search: "Search unit number", selectVisible: "Select visible units", empty: "No matching units.",
    selected: (n: number) => `${n} selected`, assign: "Assign GLB", reset: "Use default model",
    sample: "Shared sample GLB", illustrative: "Illustrative layout",
    penthouse: "PH-DUPLEX · Furnished penthouse", alternative: "Additional GLB",
    uploaded: "GLB uploaded", saved: "Models updated", updated: (n: number) => `${n} unit(s) updated`,
    error: "Unable to update apartment models", loadError: "Unable to load apartment models", retry: "Try again",
  },
  mm: {
    title: "အခန်း Detail GLB များ", back: "Layout Editor", building: "အဆောက်အအုံ",
    upload: "အခန်း GLB တင်ရန်", uploadPlaceholder: ".glb ဖိုင် ရွေးပါ", uploadHelp: "Textures ပါဝင်သော ဖိုင်ကို 200 MB အထိ တင်နိုင်ပါတယ်။",
    model: "သတ်မှတ်မည့် GLB", modelPlaceholder: "တင်ထားတဲ့ GLB ရွေးပါ", noModels: "စာရင်းထဲ ထည့်ရန် GLB တစ်ဖိုင် တင်ပါ။",
    units: "အခန်းများ", unit: "အခန်း", floor: "အထပ်", allFloors: "အထပ်အားလုံး", type: "အခန်းအမျိုးအစား", current: "လက်ရှိ မော်ဒယ်",
    search: "အခန်းနံပါတ် ရှာရန်", selectVisible: "မြင်ရတဲ့ အခန်းအားလုံး ရွေးရန်", empty: "ကိုက်ညီတဲ့ အခန်း မရှိပါ။",
    selected: (n: number) => `${n} ခန်း ရွေးထားပါတယ်`, assign: "GLB သတ်မှတ်ရန်", reset: "မူလ မော်ဒယ်သုံးရန်",
    sample: "အထပ်များအတွက် နမူနာ GLB", illustrative: "နမူနာ အခန်းပုံစံ",
    penthouse: "PH-DUPLEX · ပရိဘောဂပါ ပင့်ဟောက်စ်", alternative: "ထပ်ဆောင်း GLB",
    uploaded: "GLB တင်ပြီးပါပြီ", saved: "မော်ဒယ် သတ်မှတ်ပြီးပါပြီ", updated: (n: number) => `${n} ခန်း ပြင်ပြီးပါပြီ`,
    error: "အခန်း မော်ဒယ် မသတ်မှတ်နိုင်ပါ", loadError: "အခန်း မော်ဒယ်များ ဖတ်မရပါ", retry: "ပြန်စမ်းရန်",
  },
};

type Model = { id: string; name: string; size: number; createdAt: string };
type EditorData = {
  buildingModelName: string | null;
  floors: { id: string; name: string; level: number }[];
  units: { id: string; createdDate: string; unitNumber: string; floorId: string | null; interiorModelFileId: string | null; unitType: { name: string; isOffice: boolean } | null }[];
  models: Model[];
};

export default function ApartmentModelsPage() {
  return (
    <Suspense fallback={<Center py="xl"><Loader /></Center>}>
      <ApartmentModels />
    </Suspense>
  );
}

function ApartmentModels() {
  const { lang } = useTranslation();
  const t = copy[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const params = useSearchParams();
  const buildings = useResourceOptions("buildings");
  const buildingId = buildings.find(({ value }) => value === params.get("building"))?.value ?? buildings[0]?.value;
  const queryKey = ["unit-interior-models", buildingId];
  const query = useQuery({
    queryKey,
    queryFn: () => api<EditorData>(`${ENDPOINT}?${new URLSearchParams({ buildingId: buildingId! })}`),
    enabled: !!buildingId,
  });

  return (
    <Stack gap="lg">
      <VisitorBreadcrumb title={t.title} />
      <Group justify="space-between" align="flex-end">
        <Stack gap={4}>
          <Anchor component={Link} href={buildingId ? `/dashboard/3d-view/editor?${new URLSearchParams({ building: buildingId })}` : "/dashboard/3d-view/editor"}
            size="sm" display="flex" style={{ alignItems: "center", gap: 6 }}>
            <IconArrowLeft size={16} />{t.back}
          </Anchor>
          <Title order={2} c="apex">{t.title}</Title>
        </Stack>
        <Select label={t.building} data={buildings} value={buildingId ?? null} allowDeselect={false}
          onChange={(value) => value && router.replace(`${PATH}?${new URLSearchParams({ building: value })}`)} />
      </Group>
      {query.isLoading && <Center py="xl"><Loader /></Center>}
      {query.isError && (
        <Alert color="red" title={t.loadError}>
          <Button size="xs" variant="subtle" color="red" onClick={() => void query.refetch()}>{t.retry}</Button>
        </Alert>
      )}
      {buildingId && query.data && (
        <Assignments key={buildingId + ":" + (params.get("unit") ?? "")}
          buildingId={buildingId} initialUnitId={params.get("unit")} data={query.data} t={t} />
      )}
    </Stack>
  );
}

function Assignments({ buildingId, initialUnitId, data, t }: {
  buildingId: string;
  initialUnitId: string | null;
  data: EditorData;
  t: typeof copy.en;
}) {
  const qc = useQueryClient();
  const initialUnit = data.units.find(({ id }) => id === initialUnitId);
  const [checked, setChecked] = useState(() => new Set(initialUnit ? [initialUnit.id] : []));
  const [floorId, setFloorId] = useState<string | null>(initialUnit?.floorId ?? null);
  const [search, setSearch] = useState("");
  const [modelId, setModelId] = useState<string | null>(initialUnit?.interiorModelFileId ?? null);

  const fail = (error: Error) => notifications.show({ color: "red", title: t.error, message: error.message });
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.set("file", file);
      return api<Model>(ENDPOINT, { method: "POST", body });
    },
    onSuccess: (model) => {
      qc.setQueryData<EditorData>(["unit-interior-models", buildingId], (previous) =>
        previous ? { ...previous, models: [model, ...previous.models] } : previous);
      setModelId(model.id);
      notifications.show({ color: "green", title: t.uploaded, message: model.name });
      void qc.invalidateQueries({ queryKey: ["unit-interior-models"] });
    },
    onError: fail,
  });
  const save = useMutation({
    mutationFn: (modelFileId: string | null) => api<{ count: number }>(ENDPOINT, {
      method: "PATCH",
      json: { buildingId, unitIds: [...checked], modelFileId },
    }),
    onSuccess: async ({ count }) => {
      notifications.show({ color: "green", title: t.saved, message: t.updated(count) });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["unit-interior-models", buildingId] }),
        qc.invalidateQueries({ queryKey: ["scene"] }),
        qc.invalidateQueries({ queryKey: ["units"] }),
      ]);
    },
    onError: fail,
  });

  const floorById = new Map(data.floors.map((floor) => [floor.id, floor]));
  const modelById = new Map(data.models.map((model) => [model.id, model]));
  const query = search.trim().toLowerCase();
  const dateRange = useListDateRange();
  const visible = data.units.filter((unit) => dateRange.matches(unit.createdDate) && (!floorId || unit.floorId === floorId) && unit.unitNumber.toLowerCase().includes(query));
  const shownSelected = visible.filter(({ id }) => checked.has(id)).length;
  const allShownSelected = visible.length > 0 && shownSelected === visible.length;
  const canReset = data.units.some((unit) => checked.has(unit.id) && unit.interiorModelFileId);
  const busy = upload.isPending || save.isPending;
  const toggle = (ids: string[], select: boolean) => setChecked((current) => {
    const next = new Set(current);
    for (const id of ids) {
      if (select) next.add(id);
      else next.delete(id);
    }
    return next;
  });

  return (
    <>
      <Paper withBorder radius="md" p="md">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <FileInput label={t.upload} description={t.uploadHelp} placeholder={t.uploadPlaceholder}
            inputWrapperOrder={["label", "input", "description", "error"]}
            accept=".glb,model/gltf-binary" leftSection={upload.isPending ? <Loader size={16} /> : <IconUpload size={16} />}
            value={null} disabled={busy} onChange={(file) => file && upload.mutate(file)} />
          <Select label={t.model} placeholder={t.modelPlaceholder} nothingFoundMessage={t.noModels}
            data={data.models.map((model) => ({
              value: model.id,
              label: model.name + (data.models.some((other) => other.id !== model.id && other.name === model.name)
                ? " (" + new Date(model.createdAt).toLocaleString() + ")" : ""),
            }))} value={modelId} onChange={setModelId} disabled={busy} searchable clearable />
        </SimpleGrid>
      </Paper>

      <Paper withBorder radius="md" p="md">
        <Stack gap="md">
          <Title order={3} size="h4">{t.units}</Title>
          <Group align="flex-end">
            <ListDateFields range={dateRange} />
            <Select label={t.floor} placeholder={t.allFloors} clearable value={floorId} onChange={setFloorId}
              data={data.floors.map(({ id, name }) => ({ value: id, label: name }))} />
            <TextInput aria-label={t.search} placeholder={t.search} value={search}
              onChange={(event) => setSearch(event.currentTarget.value)} leftSection={<IconSearch size={16} />} />
          </Group>
          <Group justify="space-between">
            <Text size="sm" role="status" c="dimmed">{t.selected(checked.size)}</Text>
            <Group gap="xs">
              <Button data-page-action="edit" variant="default" disabled={busy || !canReset} onClick={() => save.mutate(null)}>{t.reset}</Button>
              <Button data-page-action="edit" color="apex" disabled={busy || !modelId || !checked.size} onClick={() => modelId && save.mutate(modelId)}>
                {t.assign}
              </Button>
            </Group>
          </Group>
          <ListExportButtons title={t.units} source={{
            rows: visible.filter(unit => !checked.size || checked.has(unit.id)).map(unit => ({
              unitNumber: unit.unitNumber,
              floor: unit.floorId ? floorById.get(unit.floorId)?.name : "",
              unitType: unit.unitType?.name,
              assignedModel: unit.interiorModelFileId ? modelById.get(unit.interiorModelFileId)?.name : "",
            })),
            columns: ["unitNumber", "floor", "unitType", "assignedModel"],
          }} />
        <Table.ScrollContainer minWidth={480} type="native" style={{ maxHeight: 480, overflow: "auto" }}>
            <Table stickyHeader stickyHeaderOffset={0} highlightOnHover verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={44}>
                    <Checkbox aria-label={t.selectVisible} checked={allShownSelected} indeterminate={shownSelected > 0 && !allShownSelected}
                      disabled={busy || !visible.length}
                      onChange={(event) => toggle(visible.map(({ id }) => id), event.currentTarget.checked)} />
                  </Table.Th>
                  <Table.Th>{t.unit}</Table.Th>
                  <Table.Th>{t.floor}</Table.Th>
                  <Table.Th>{t.type}</Table.Th>
                  <Table.Th>{t.current}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {visible.map((unit) => {
                  const floor = unit.floorId ? floorById.get(unit.floorId) : undefined;
                  const assigned = unit.interiorModelFileId ? modelById.get(unit.interiorModelFileId) : undefined;
                  const identity = {
                    unitNumber: unit.unitNumber, type: unit.unitType?.name ?? "", isOffice: unit.unitType?.isOffice ?? false,
                  };
                  const plan = residencePlan(identity, floor?.level);
                  const presentation = plan ? `${plan.code} · Unit ${plan.sample} (3D)` : isPenthouse(identity) ? t.penthouse : null;
                  const defaultName = standardApartmentModel(floor?.level) ? t.sample : data.buildingModelName ?? t.illustrative;
                  return (
                    <Table.Tr key={unit.id} bg={checked.has(unit.id) ? "var(--mantine-color-blue-light)" : undefined}>
                      <Table.Td>
                        <Checkbox aria-label={unit.unitNumber} checked={checked.has(unit.id)} disabled={busy}
                          onChange={(event) => toggle([unit.id], event.currentTarget.checked)} />
                      </Table.Td>
                      <Table.Td>
                        <Anchor component={Link} fw={600}
                          href={`/dashboard/3d-view?${new URLSearchParams({ building: buildingId, unit: unit.id })}`}>
                          {unit.unitNumber}
                        </Anchor>
                      </Table.Td>
                      <Table.Td>{floor?.name ?? "—"}</Table.Td>
                      <Table.Td>{unit.unitType?.name ?? "—"}</Table.Td>
                      <Table.Td style={{ overflowWrap: "anywhere" }}>
                        {presentation ? (
                          <>
                            {presentation}
                            {assigned && <Text size="xs" c="dimmed">{t.alternative} · {assigned.name}</Text>}
                          </>
                        ) : assigned?.name ?? <Text size="sm" c="dimmed">{defaultName}</Text>}
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {!visible.length && <Text c="dimmed" ta="center" py="sm">{t.empty}</Text>}
        </Stack>
      </Paper>
    </>
  );
}
