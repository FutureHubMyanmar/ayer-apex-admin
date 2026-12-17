"use client";

import { ReportTableToolbar } from "../report-table-toolbar";
import { useReportSelection } from "../use-report-selection";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, ActionIcon, Badge, Pagination, UnstyledButton, Center, Checkbox } from "@mantine/core";
import { IconHome, IconChevronLeft, IconEye, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { useReportDates } from "../use-report-dates";
import Link from "next/link";

export default function OccupancyReportPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activePage, setPage] = useState(1);
  const dates = useReportDates(() => setPage(1));
  const [search, setSearch] = useState("");

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  

  const itemsPerPage = 5;

  const { lang } = useTranslation();

  

  const t = {
    en: {
      title: "Occupancy Report",
      subtitle: "Generate reports on property occupancy rates and vacancies.",
      back: "Back to Reports",
      comingSoon: "Occupancy reporting system is coming soon.",
    },
    mm: {
      title: "နေထိုင်မှုအစီရင်ခံစာ",
      subtitle: "အိမ်ခြံမြေနေထိုင်မှုနှုန်းထားများနှင့် လစ်လပ်မှုများအတွက် အစီရင်ခံစာများထုတ်လုပ်ပါ။",
      back: "အစီရင်ခံစာများစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "နေထိုင်မှုအစီရင်ခံစာစနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const { data: reportRows = [] } = useQuery({ queryKey: ["report", "occupancy"], queryFn: () => api<any[]>("/api/reports/occupancy") });
  const query = search.trim().toLowerCase();
  const filteredRows = reportRows.filter((row) =>
    dates.matches(row) &&
    [row.code, row.title, row.period, row.status].some((value) =>
      String(value ?? "").toLowerCase().includes(query),
    ),
  );
  const sortedData = filteredRows.sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const pageRows = sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage);
  const selection = useReportSelection(pageRows.map((item) => item.id));
  const exportRows = selection.hasSelection ? sortedData.filter(item => selection.isChecked(item.id)) : sortedData;

  return (
    <Stack gap="xl" p="md">
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group gap="sm">
          <Button 
            component={Link} 
            href="/dashboard/reports" 
            variant="subtle" 
            leftSection={<IconChevronLeft size={16} />}
            color="gray"
          >
            {t.back}
          </Button>
        </Group>
      </Group>

      
      <Paper p="md" radius="md" withBorder shadow="sm">
        <ReportTableToolbar title={t.title} source={{ rows: exportRows, columns: ["code", "title", "totalUnits", "occupied", "rate", "status"] }}
          search={search}
          dates={dates}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          onExport={() => dates.exportCsv("occupancy-report.csv", exportRows)}
        />

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th w={44}>
                <Checkbox
                  color="var(--sidebar-blue)"
                  aria-label={lang === "mm" ? "ဤစာမျက်နှာရှိ အတန်းအားလုံးကို ရွေးရန်" : "Select all rows on this page"}
                  checked={selection.allChecked}
                  indeterminate={selection.someChecked}
                  disabled={!pageRows.length}
                  onChange={(event) => selection.setPageChecked(event.currentTarget.checked)}
                />
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Report ID</span>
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('title')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Report Title</span>
                    <Center>
                      {sortConfig?.key === 'title' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('totalUnits')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Total Units</span>
                    <Center>
                      {sortConfig?.key === 'totalUnits' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('occupied')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Occupied</span>
                    <Center>
                      {sortConfig?.key === 'occupied' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Occupancy Rate</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Status</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {pageRows.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>
                  <Checkbox
                    color="var(--sidebar-blue)"
                    aria-label={lang === "mm" ? `${item.code} ကို ရွေးရန်` : `Select report ${item.code}`}
                    checked={selection.isChecked(item.id)}
                    onChange={(event) => selection.setChecked(item.id, event.currentTarget.checked)}
                  />
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={500} c="dark">{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="teal" radius="md">
                      <IconHome size={18} />
                    </ThemeIcon>
                    <Text size="sm" fw={600} c="dark">{item.title}</Text>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500} c="dark">{item.totalUnits}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500} c="dark">{item.occupied}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500} c="dark">{item.rate}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge 
                    variant="light" 
                    color={
                      item.status === 'High' ? 'green' : 
                      item.status === 'Normal' ? 'blue' : 'orange'
                    } 
                    fw={700}
                  >
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon component={Link} aria-label="View report" href={`/dashboard/reports/occupancy/${encodeURIComponent(item.id)}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {filteredRows.length ? (activePage - 1) * itemsPerPage + 1 : 0} to {Math.min(activePage * itemsPerPage, filteredRows.length)} of {filteredRows.length} entries
          </Text>
          <Pagination total={Math.ceil(filteredRows.length / itemsPerPage)} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </Paper>
    </Stack>
  );
}
