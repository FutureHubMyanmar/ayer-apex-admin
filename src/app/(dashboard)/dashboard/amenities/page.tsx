"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {
  Title,
  Paper,
  Table,
  Group,
  Button,
  Badge,
  Stack,
  Text,
  ActionIcon,
  ThemeIcon,
  Avatar,
  Box,
  TextInput,
  Pagination,
  Collapse,
  SimpleGrid,
  Select,
} from "@mantine/core";
import { 
  IconPlus, 
  IconSearch, 
  IconEdit, 
  IconTrash, 
  IconExternalLink, 
  IconMicrophone, 
  IconGlassFull, 
  IconMoodKid, 
  IconBallFootball, 
  IconBooks, 
  IconDeviceTv, 
  IconPool,
  IconBarbell,
  IconMeat,
  IconFilter,
  IconBuilding,
  IconTrees,
  IconArmchair
} from "@tabler/icons-react";

// Amenity records store an icon key; map it to the icon component
const AMENITY_ICONS: Record<string, typeof IconBuilding> = {
  pool: IconPool,
  gym: IconBarbell,
  bbq: IconMeat,
  meeting: IconArmchair,
  event: IconGlassFull,
  karaoke: IconMicrophone,
  playground: IconMoodKid,
  sports: IconBallFootball,
  library: IconBooks,
  cinema: IconDeviceTv,
  garden: IconTrees,
  building: IconBuilding,
};
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";


const translations = {
  en: {
    title: "Amenities & Facilities",
    subtitle: "Manage property amenities and track usage status.",
    addBtn: "Add Amenity",
    searchPlaceholder: "Search amenities...",
    tableHeaders: {
      amenity: "Amenity Name",
      status: "Status",
      capacity: "Capacity",
      schedule: "Schedule",
      actions: "Actions",
    },
    statuses: {
      Open: "Open",
      Reserved: "Reserved",
      Maintenance: "Maintenance",
    },
    amenityTitles: {
      "Swimming Pool": "Swimming Pool",
      "Gym Center": "Gym Center",
      "BBQ Area": "BBQ Area",
      "Function Hall": "Function Hall",
      "Karaoke Room": "Karaoke Room",
      "Sky Bar": "Sky Bar",
      "Children Playground": "Children Playground",
      "Futsal Court": "Futsal Court",
      "Reading Lounge": "Reading Lounge",
      "Cinema Room": "Cinema Room",
    },
  },
  mm: {
    title: "သာယာအဆင်ပြေမှုများနှင့် အဆောက်အအုံများ",
    subtitle: "အိမ်ခြံမြေ၏ ဝန်ဆောင်မှုများနှင့် အခြေအနေများကို စီမံခန့်ခွဲပါ။",
    addBtn: "ဝန်ဆောင်မှုအသစ်ထည့်ရန်",
    searchPlaceholder: "ရှာဖွေရန်...",
    tableHeaders: {
      amenity: "ဝန်ဆောင်မှုအမည်",
      status: "အခြေအနေ",
      capacity: "ဆံ့ဝင်ဦးရေ",
      schedule: "အချိန်ဇယား",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    statuses: {
      Open: "ဖွင့်လှစ်ထား",
      Reserved: "ကြိုတင်မှာယူထား",
      Maintenance: "ပြုပြင်ထိန်းသိမ်းဆဲ",
    },
    amenityTitles: {
      "Swimming Pool": "ရေကူးကန်",
      "Gym Center": "အားကစားခန်းမ",
      "BBQ Area": "အကင်စားသောက်ရန်နေရာ",
      "Function Hall": "အခမ်းအနားခန်းမ",
      "Karaoke Room": "ကာရာအိုကေခန်း",
      "Sky Bar": "Sky Bar",
      "Children Playground": "ကလေးကစားကွင်း",
      "Futsal Court": "ဖူဆယ်ကွင်း",
      "Reading Lounge": "စာဖတ်ခန်း",
      "Cinema Room": "ရုပ်ရှင်ခန်း",
    },
  },
};

export default function AmenitiesPage() {
  const crud = useCrud("amenities");
  const amenities = crud.rows;
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = DEFAULT_PAGE_SIZE;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const { lang, mounted } = useTranslation();
  
  
  
  const t = translations[lang as keyof typeof translations] || translations.en;

  const filteredAmenities = amenities.filter((item) => dateRange.matches(item._raw?.createdAt) &&
    (!statusFilter || item.status === statusFilter) &&
    matchesResourceSearch(item, search, ["code", "title", "schedule"])
  );
  const rows = filteredAmenities.map((item) => {
    const id = item.code;
    const AmenityIcon = AMENITY_ICONS[item.icon] ?? IconBuilding;
    return (
      <Table.Tr key={item.id} style={{ transition: 'all 0.2s ease' }}>
        <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
        <Table.Td>
          <Group gap="md">
            <ThemeIcon 
              variant="light" 
              color={item.color} 
              size={42} 
              radius="lg"
              style={{ boxShadow: `0 4px 10px var(--mantine-color-${item.color}-1)` }}
            >
              <AmenityIcon size={20} />
            </ThemeIcon>
            <Stack gap={0}>
              <Text fw={700} size="sm">
                {t.amenityTitles[item.title as keyof typeof t.amenityTitles] || item.title}
              </Text>
              <Text size="xs" c="dimmed" fw={600} lts={0.5}>{id}</Text>
            </Stack>
          </Group>
        </Table.Td>
        <Table.Td>
          <Badge 
            variant="light" 
            color={item.status === "Open" ? "teal" : item.status === "Reserved" ? "blue" : "red"}
            size="md"
            radius="sm"
            style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}
          >
            {t.statuses[item.status as keyof typeof t.statuses] || item.status}
          </Badge>
        </Table.Td>
        <Table.Td style={{ whiteSpace: "nowrap" }}>
          <Text size="sm" fw={600} c="gray.7">{item.capacity}</Text>
        </Table.Td>
        <Table.Td>
          <Group gap={6}>
            <Text size="sm" fw={600} c="gray.7">{item.schedule}</Text>
          </Group>
        </Table.Td>
        <Table.Td>
          <Group gap={4} justify="flex-end">
            <ActionIcon 
              variant="light" 
              color="blue" 
              radius="md"
              size="lg"
              title="Details"
              component={Link}
              href={`/dashboard/amenities/${item.id}`}
            >
              <IconExternalLink size={18} />
            </ActionIcon>
            <ActionIcon data-page-action="edit" data-action-resource="amenities" variant="light" color="blue" radius="md" size="lg" title="Edit" onClick={() => crud.openEdit(item)}>
              <IconEdit size={18} />
            </ActionIcon>
            <ActionIcon data-page-action="delete" data-action-resource="amenities" variant="light" color="red" radius="md" size="lg" title="Delete" onClick={() => crud.confirmDelete(item)}>
              <IconTrash size={18} />
            </ActionIcon>
          </Group>
        </Table.Td>
      </Table.Tr>
    );
  });

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb title={t.title} />
      {crud.modal}
      <Group justify="space-between" align="flex-end">
        <Stack gap={4}>
          <Title order={2} c="apex" style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-1px' }}>{t.title}</Title>
          <Text c="dimmed" size="sm" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="amenities" onClick={() => crud.openCreate()}
          leftSection={<IconPlus size={18} />} 
          color="apex" 
          radius="md" 
          size="md"
          style={{ boxShadow: '0 4px 15px rgba(1, 79, 134, 0.25)' }}
        >
          {t.addBtn}
        </Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: filteredAmenities, columns: [["code", "title"], "status", "capacity", "schedule"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
            <ListFilterPanel mt="md" mb="md"
              onReset={() => {
                dateRange.reset();
                setStatusFilter(null);
                setSearch("");
                setPage(1);
              }}
            >
              <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
                <Select
                  label={<Text fw={600} size="sm" mb={5}>Status</Text>}
                  placeholder="Status"
                  data={["Open", "Reserved", "Maintenance"]}
                  size="md"
                  radius="md"
                  clearable
                  value={statusFilter}
                  onChange={(value) => { setStatusFilter(value); setPage(1); }}
                />
                <ListDateFields range={dateRange} />
              </SimpleGrid>
            </ListFilterPanel>

        <Table.ScrollContainer minWidth={800} mt="xs">
          <Table verticalSpacing="md" horizontalSpacing="lg" highlightOnHover>
            <Table.Thead bg="apex">
              <Table.Tr>
                <Table.Th data-export-select w={44}><ExportSelectAll ids={filteredAmenities.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
                <Table.Th fw={700} fz="sm" c="white">{t.tableHeaders.amenity}</Table.Th>
                <Table.Th fw={700} fz="sm" c="white">{t.tableHeaders.status}</Table.Th>
                <Table.Th fw={700} fz="sm" c="white">{t.tableHeaders.capacity}</Table.Th>
                <Table.Th fw={700} fz="sm" c="white">{t.tableHeaders.schedule}</Table.Th>
                <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">{t.tableHeaders.actions}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
          </Table>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {rows.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
        </Table.ScrollContainer>
      </ResourceListPanel>
    </Stack>
  );
}
