"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import Link from "next/link";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Stack, ActionIcon, Text, ThemeIcon, Badge , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconPlus, IconSearch, IconFileText, IconTrash, IconEye, IconEdit, IconFileTypePdf, IconFileTypeXls , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Document Repository",
    subtitle: "Access and manage property documents, manuals, and reports.",
    addBtn: "Upload Document",
    searchPlaceholder: "Search documents by name, type or ID...",
    table: {
      name: "Document Name",
      type: "Type",
      size: "Size",
      date: "Date Added",
      actions: "Actions",
    },
    docNames: {
      "Building Rules & Regulations.pdf": "Building Rules & Regulations.pdf",
      "Maintenance Schedule 2024.xlsx": "Maintenance Schedule 2024.xlsx",
      "Resident Directory 2024.pdf": "Resident Directory 2024.pdf",
    },
  },
  mm: {
    title: "စာရွက်စာတမ်းများ သိမ်းဆည်းရာနေရာ",
    subtitle: "အိမ်ခြံမြေ စာရွက်စာတမ်းများ၊ လမ်းညွှန်ချက်များနှင့် အစီရင်ခံစာများကို ကြည့်ရှုစီမံပါ။",
    addBtn: "စာရွက်စာတမ်း တင်ရန်",
    searchPlaceholder: "အမည်၊ အမျိုးအစား သို့မဟုတ် နံပါတ်ဖြင့် ရှာဖွေရန်...",
    table: {
      name: "စာရွက်စာတမ်းအမည်",
      type: "အမျိုးအစား",
      size: "ပမာဏ",
      date: "တင်သည့်ရက်စွဲ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    docNames: {
      "Building Rules & Regulations.pdf": "အဆောက်အအုံ စည်းမျဉ်းစည်းကမ်းများ.pdf",
      "Maintenance Schedule 2024.xlsx": "ပြုပြင်ထိန်းသိမ်းမှု အစီအစဉ် ၂၀၂၄.xlsx",
      "Resident Directory 2024.pdf": "နေထိုင်သူများ လမ်းညွှန် ၂၀၂၄.pdf",
    },
  },
};

const getFileIcon = (type: string) => {
  switch (type) {
    case "PDF": return <IconFileTypePdf size={18} color="var(--mantine-color-red-6)" />;
    case "Excel": return <IconFileTypeXls size={18} color="var(--mantine-color-green-6)" />;
    default: return <IconFileText size={18} color="var(--mantine-color-blue-6)" />;
  }
};

export default function DocumentsPage() {
  const crud = useCrud("documents");
  const elements = crud.rows;
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filters = useListFilters(elements, {"type": "Document type"}, () => setPage(1), () => setSearch(""));
  const sortedData = elements.filter((row) => filters.matches(row) && matchesResourceSearch(row, search, ["code", "name", "type", "date"])).sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const [activePage, setPage] = useState(1);
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon variant="light" color="gray" size="lg">
            {getFileIcon(element.type)}
          </ThemeIcon>
          <div>
            <Text size="sm" fw={500}>
              {t.docNames[element.name as keyof typeof t.docNames] || element.name}
            </Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </div>
        </Group>
      </Table.Td>
      <Table.Td>
        <Badge variant="light" color={element.type === "PDF" ? "red" : "green"}>
          {element.type}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Text size="sm">{element.size}</Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm" c="dimmed">{element.date}</Text>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon title="View details" onClick={() => crud.openView(element)} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="documents" variant="subtle" color="blue" onClick={() => crud.openEdit(element)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon data-page-action="delete" data-action-resource="documents" variant="subtle" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title={t.title} />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="documents" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex">{t.addBtn}</Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [["name", "code"], "type", "size", "date"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {filters.panel}
        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.name}</span>
                    <Center>
                      {sortConfig?.key === 'code' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('name')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.type}</span>
                    <Center>
                      {sortConfig?.key === 'name' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('type')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.size}</span>
                    <Center>
                      {sortConfig?.key === 'type' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('size')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.date}</span>
                    <Center>
                      {sortConfig?.key === 'size' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th data-actions-column c="white" ta="right">{t.table.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {rows.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
