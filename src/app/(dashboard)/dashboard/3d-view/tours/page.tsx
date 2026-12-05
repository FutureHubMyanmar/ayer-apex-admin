"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ActionIcon, Badge, Box, Button, Card, Center, Group, Modal, Select, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconEdit, IconPlus, IconSearch, IconTrash, IconView360 } from "@tabler/icons-react";
import { useCrud } from "@/components/crud/use-crud";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";

const PanoramaViewer = dynamic(() => import("@/components/three/panorama-viewer"), { ssr: false });

const T = {
  en: {
    title: "360° Tours",
    subtitle: "Upload 360° photos (equirectangular, 2:1 ratio, from a 360 camera or phone panorama mode) of units, lobbies and amenities. Drag inside the photo to look around.",
    add: "Add 360° Photo", search: "Search title or unit…", building: "Building", empty: "No 360° photos yet.", view: "View 360°",
  },
  mm: {
    title: "360° ဓာတ်ပုံများ",
    subtitle: "အခန်း၊ lobby နှင့် အများသုံးနေရာများ၏ 360° ဓာတ်ပုံ (2:1 အချိုး၊ 360 camera သို့မဟုတ် ဖုန်း panorama) များကို တင်ပါ။ ဓာတ်ပုံထဲတွင် ဆွဲ၍ ပတ်ပတ်လည် ကြည့်နိုင်ပါသည်။",
    add: "360° ဓာတ်ပုံ ထည့်ရန်", search: "ခေါင်းစဉ် သို့မဟုတ် အခန်း ရှာရန်…", building: "အဆောက်အအုံ", empty: "360° ဓာတ်ပုံ မရှိသေးပါ။", view: "360° ကြည့်ရန်",
  },
};

export default function ToursPage() {
  const { lang } = useTranslation();
  const t = T[lang === "mm" ? "mm" : "en"];
  const crud = useCrud("panoramas");
  const [query, setQuery] = useState("");
  const [building, setBuilding] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ResourceRow | null>(null);

  const buildings = Array.from(new Set(crud.rows.map((r) => r.building).filter((b) => b && b !== "-")));
  const q = query.trim().toLowerCase();
  const rows = crud.rows.filter(
    (r) => (!building || r.building === building) && (!q || r.title.toLowerCase().includes(q) || r.unit.toLowerCase().includes(q))
  );

  return (
    <Stack gap="xl" p="md">
      {crud.modal}
      <Group justify="space-between" align="flex-end">
        <Stack gap={4} maw={760}>
          <Title order={2} c="#014F86">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">{t.add}</Button>
      </Group>

      <ListFilterPanel inline onReset={() => {
        setQuery("");
        setBuilding(null);
      }}>
        <TextInput w={{ base: "100%", sm: 260 }} leftSection={<IconSearch size={16} />} placeholder={t.search} value={query} onChange={(e) => setQuery(e.currentTarget.value)} />
        <Select w={200} placeholder={t.building} data={buildings} value={building} onChange={setBuilding} clearable />
      </ListFilterPanel>

      {rows.length === 0 && !crud.isLoading ? (
        <Center py={80}><Text c="dimmed">{t.empty}</Text></Center>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }} spacing="lg">
          {rows.map((r) => (
            <Card key={r.id} withBorder radius="md" padding="sm" shadow="sm">
              <Card.Section>
                <Box
                  h={170}
                  onClick={() => setViewing(r)}
                  style={{
                    cursor: "pointer",
                    backgroundImage: r.imageUrl ? `url(${r.imageUrl})` : undefined,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundColor: "#212529",
                    position: "relative",
                  }}
                >
                  <Badge pos="absolute" top={10} left={10} color="teal" leftSection={<IconView360 size={12} />}>360°</Badge>
                </Box>
              </Card.Section>
              <Group justify="space-between" mt="sm" wrap="nowrap">
                <Stack gap={0} style={{ minWidth: 0 }}>
                  <Text fw={700} truncate>{r.title}</Text>
                  <Text size="xs" c="dimmed" truncate>{[r.building, r.unit].filter((x) => x && x !== "-").join(" · ") || r.code}</Text>
                </Stack>
                <Group gap={4} wrap="nowrap">
                  <ActionIcon variant="subtle" color="teal" onClick={() => setViewing(r)} aria-label={t.view}><IconView360 size={16} /></ActionIcon>
                  <ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(r)} aria-label="Edit"><IconEdit size={16} /></ActionIcon>
                  <ActionIcon variant="subtle" color="red" onClick={() => crud.confirmDelete(r)} aria-label="Delete"><IconTrash size={16} /></ActionIcon>
                </Group>
              </Group>
              {r.description && <Text size="xs" c="dimmed" mt={4} lineClamp={2}>{r.description}</Text>}
            </Card>
          ))}
        </SimpleGrid>
      )}

      <Modal opened={!!viewing} onClose={() => setViewing(null)} title={viewing?.title} size="90%" centered>
        {viewing?.imageUrl && <PanoramaViewer url={viewing.imageUrl} height="70vh" />}
      </Modal>
    </Stack>
  );
}
