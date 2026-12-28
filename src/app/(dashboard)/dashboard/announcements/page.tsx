"use client";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuPage } from "@/lib/client/menu-page";


import { ExportSelectionProvider, ExportSelectRow, ExportSelectAll } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";

import { Pagination } from "@mantine/core";
import { useCrud } from "@/components/crud/use-crud";
import { SimpleGrid, Divider, Paper, Group, Button, TextInput, Stack, Card, Text, Badge, ThemeIcon, ActionIcon } from "@mantine/core";
import { IconPlus, IconSearch, IconSpeakerphone, IconCalendar, IconEye, IconEdit, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useState } from "react";
import { matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import visitorStyles from "@/components/visitor/visitor-registration.module.css";


const translations = {
  en: {
    title: "Announcements",
    subtitle: "Broadcast important news and updates to all residents.",
    addBtn: "Create Announcement",
    selectAll: "Select all",
    search: "Search",
    searchPlaceholder: "Search announcements...",
    priorityLabel: "Priority",
    priorities: {
      High: "High",
      Medium: "Medium",
      Low: "Low",
    },
  },
  mm: {
    title: "အသိပေးချက်များ",
    subtitle: "နေထိုင်သူများအားလုံးအတွက် အရေးကြီးသော သတင်းနှင့် အပ်ဒိတ်များကို ကြေညာပါ။",
    addBtn: "အသိပေးချက်အသစ်ဖန်တီးရန်",
    selectAll: "အားလုံးရွေးရန်",
    search: "ရှာဖွေရန်",
    searchPlaceholder: "အသိပေးချက်များကို ရှာဖွေရန်...",
    priorityLabel: "ဦးစားပေး",
    priorities: {
      High: "အရေးကြီး",
      Medium: "အလယ်အလတ်",
      Low: "သာမန်",
    },
  },
};

export default function AnnouncementsPage() {
  const crud = useCrud("announcements", undefined, false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const dateRange = useListDateRange(setPage);
  const pageData = useMenuPage("announcements", { page, search, start: dateRange.startDate, end: dateRange.endDate });
  const filtered = pageData.rows;
  const { lang } = useTranslation();
  const t = translations[lang];

  

  return (
    <Stack gap="xl" className={visitorStyles.page}>
      {crud.modal}
      <PageHeading breadcrumb={<VisitorBreadcrumb />}
        title={t.title} subtitle={t.subtitle}
        action={<Button data-page-action="create" data-action-resource="announcements" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />}>{t.addBtn}</Button>} />

      <ExportSelectionProvider><Paper p="md" radius="md" withBorder shadow="sm">
        <Group justify="space-between" gap="xs">
          <ExportSelectAll label={t.selectAll} ids={filtered.map(row => String(row.id))} />
          <Group ml="auto">
            <ListExportButtons title={t.title} source={{ rows: pageData.exportRows, columns: ["code", "title", "content", "priority", "date"] }} />
          </Group>
        </Group>
        <Divider mt="sm" />
        <SimpleGrid className={visitorStyles.searchPanel} lang={lang === "mm" ? "my" : "en"}
          cols={{ base: 1, sm: 3 }} spacing="sm" mb="md" style={{ paddingInline: 0 }}>
          <TextInput
            label={t.search}
            placeholder={t.searchPlaceholder}
            leftSection={<IconSearch size={16} />}
            radius="md"
            classNames={{ label: visitorStyles.inputLabel, input: visitorStyles.filterInput }}
            value={search}
            onChange={(event) => { setPage(1); setSearch(event.currentTarget.value); }}
          />
          <ListDateFields range={dateRange} classNames={{ label: visitorStyles.inputLabel, input: visitorStyles.filterInput, placeholder: visitorStyles.datePlaceholder }} />
        </SimpleGrid>
        <Stack gap="md">
          {filtered.map((item) => (
            <Card key={item.id} withBorder padding="lg" radius="md">
              <Group justify="space-between" align="flex-start" mb="xs">
                <Group gap="sm">
                  <ExportSelectRow id={String(item.id)} />
                  <ThemeIcon 
                    size="lg" 
                    variant="light" 
                    color={item.priority === "High" ? "red" : item.priority === "Medium" ? "orange" : "blue"}
                  >
                    <IconSpeakerphone size={20} />
                  </ThemeIcon>
                  <div>
                    <Text fw={700} size="lg">{item.title}</Text>
                    <Group gap={4} mt={2}>
                      <IconCalendar size={12} style={{ color: "var(--mantine-color-dimmed)" }} />
                      <Text size="xs" c="dimmed">{item.date}</Text>
                    </Group>
                  </div>
                </Group>
                <Group gap="xs">
                  <Badge variant="light" color={item.priority === "High" ? "red" : item.priority === "Medium" ? "orange" : "blue"}>
                    {t.priorities[item.priority as keyof typeof t.priorities] || item.priority} {t.priorityLabel}
                  </Badge>
                  <ActionIcon variant="subtle" color="gray" title="View details" aria-label="View details" onClick={() => crud.openView(item)}><IconEye size={16} /></ActionIcon>
                  <ActionIcon data-page-action="edit" data-action-resource="announcements" variant="subtle" color="gray" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                  <ActionIcon data-page-action="delete" data-action-resource="announcements" variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                </Group>
              </Group>
              <Text size="sm" mt="sm" style={{ lineHeight: 1.6 }}>{item.content}</Text>
            </Card>
          ))}
        </Stack>
      </Paper></ExportSelectionProvider>
      {pageData.total > DEFAULT_PAGE_SIZE && <Pagination value={page} onChange={setPage} total={Math.ceil(pageData.total / DEFAULT_PAGE_SIZE)} />}
    </Stack>
  );
}
