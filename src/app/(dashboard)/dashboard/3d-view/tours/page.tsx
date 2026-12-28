"use client";

import { ExportSelectionProvider, ExportSelectRow, ExportSelectAll } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListExportButtons } from "@/components/crud/list-export-buttons";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ActionIcon, Badge, Box, Button, Center, Group, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconEdit, IconPlus, IconSearch, IconTrash, IconView360 } from "@tabler/icons-react";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import visitorStyles from "@/components/visitor/visitor-registration.module.css";
import visualStyles from "../property-visual.module.css";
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
  const dateRange = useListDateRange();
  const rows = crud.rows.filter(
    (r) => dateRange.matches(r.date) && (!building || r.building === building) && (!q || r.title.toLowerCase().includes(q) || r.unit.toLowerCase().includes(q))
  );

  return (
    <ExportSelectionProvider><Stack gap="xl" className={visualStyles.page} lang={lang === "mm" ? "my" : "en"}>
      {crud.modal}
      <PageHeading breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />} title={t.title} subtitle={t.subtitle}
        action={<Button data-page-action="create" data-action-resource="panoramas" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />}>{t.add}</Button>} />

      <SectionCard
        title={t.title} icon={<IconView360 size={18} />} iconTone="pink" variant="detail"
        actions={
          <Group align="center" gap="xs" justify="flex-end">
            <ExportSelectAll ids={rows.map(row => String(row.id))} />
            <ListExportButtons title={t.title} source={{ rows, columns: ["code", "title", "building", "unit"] }} />
          </Group>
        }
      >
        <ListFilterPanel compactReset onReset={() => {
          dateRange.reset();
          setQuery("");
          setBuilding(null);
        }}>
          <SimpleGrid className={visualStyles.filters} cols={{ base: 1, sm: 2, lg: 4 }} style={{ alignItems: "end" }}>
            <TextInput label={lang === "mm" ? "ရှာဖွေရန်" : "Search"} leftSection={<IconSearch size={16} />} placeholder={t.search} value={query} onChange={(e) => setQuery(e.currentTarget.value)} />
            <Select label={t.building} placeholder={t.building} data={buildings} value={building} onChange={setBuilding} clearable />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>
      {crud.isLoading ? <Center py={80}><Text c="dimmed">{lang === "mm" ? "ရယူနေသည်…" : "Loading photos…"}</Text></Center> : crud.error ? <Center py={80}><Text c="red">{lang === "mm" ? "ဓာတ်ပုံများ ရယူ၍မရပါ။" : "Photos could not be loaded."} <Button variant="subtle" onClick={() => void crud.refetch()}>{lang === "mm" ? "ထပ်စမ်းရန်" : "Try again"}</Button></Text></Center> : rows.length === 0 ? (
        <Center py={80}><Text c="dimmed">{t.empty}</Text></Center>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }} spacing="lg">
          {rows.map((r) => (
            <SectionCard key={r.id} title={r.title} actions={<Group className={visitorStyles.actions} gap={4} wrap="nowrap">
              <ExportSelectRow id={String(r.id)} />
              <ActionIcon className={`${visitorStyles.action} ${visitorStyles.viewAction}`} onClick={() => setViewing(r)} aria-label={t.view}><IconView360 size={16} /></ActionIcon>
              <ActionIcon data-page-action="edit" data-action-resource="panoramas" className={`${visitorStyles.action} ${visitorStyles.editAction}`} onClick={() => crud.openEdit(r)} aria-label={lang === "mm" ? "ပြင်ဆင်ရန်" : "Edit"}><IconEdit size={16} /></ActionIcon>
              <ActionIcon data-page-action="delete" data-action-resource="panoramas" className={`${visitorStyles.action} ${visitorStyles.deleteAction}`} onClick={() => crud.confirmDelete(r)} aria-label={lang === "mm" ? "ဖျက်ရန်" : "Delete"}><IconTrash size={16} /></ActionIcon>
            </Group>}>
                <Box
                  component="button"
                  type="button"
                  aria-label={`${t.view}: ${r.title}`}
                  className={visualStyles.imageButton}
                  onClick={() => setViewing(r)}
                  style={{
                    cursor: "pointer",
                    backgroundColor: "#212529",
                    position: "relative",
                  }}
                >
                  {r.imageUrl && <img key={r.imageUrl} alt="" loading="lazy" decoding="async"
                    src={r.imageUrl + "/thumbnail"}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                    onError={({ currentTarget }) => {
                      if (currentTarget.getAttribute("src") !== r.imageUrl) currentTarget.src = r.imageUrl;
                    }} />}
                  <Badge pos="absolute" top={10} left={10} color="teal" leftSection={<IconView360 size={12} />}>360°</Badge>
                </Box>
              <Text size="xs" c="dimmed" mt="sm">{[r.building, r.unit].filter((x) => x && x !== "-").join(" · ") || r.code}</Text>
              {r.description && <Text size="xs" c="dimmed" mt={4} lineClamp={2}>{r.description}</Text>}
            </SectionCard>
          ))}
        </SimpleGrid>
      )}
      </SectionCard>

      <AdminModal opened={!!viewing} onClose={() => setViewing(null)} title={viewing?.title ?? t.view} lang={lang === "mm" ? "my" : "en"} size="90%">
        {viewing?.imageUrl && <PanoramaViewer url={viewing.imageUrl} height="70vh" />}
      </AdminModal>
    </Stack></ExportSelectionProvider>
  );
}
