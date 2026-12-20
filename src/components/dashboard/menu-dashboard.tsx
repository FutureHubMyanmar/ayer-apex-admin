"use client";

import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { RecordViewLink } from "@/components/dashboard/record-view-link";

import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useListFilters } from "@/components/crud/use-list-filters";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert, Badge, Box, Button, Center, Grid, Group, Paper, Progress, Select,
  Skeleton, Stack, Text, Title,
} from "@mantine/core";
import { IconChartBar, IconChartPie, IconLayoutDashboard, IconRefresh, IconPlus } from "@tabler/icons-react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { DashboardChartContainer } from "./dashboard-chart-container";
import { ElectricityGauges, electricitySummaryQueryKey } from "./electricity-gauges";
import type { DashboardSummary } from "@/lib/dashboard-summary";
import { menuSummary } from "@/lib/client/menu-summary";
import { appDayjs as dayjs } from "@/lib/date-time";
import { useTranslation } from "@/hooks/useTranslation";
import { ApiError } from "@/lib/client/api";
import type { DashboardLabel, DashboardSource, MenuDashboard } from "@/lib/menu-dashboards";
import classes from "./menu-dashboard.module.css";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { unitDirectoryQuery } from "@/lib/client/property-page";
import { menuQueries } from "@/lib/client/menu-page";
import { type ResourceRow } from "@/lib/client/use-resource";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { OverviewCards } from "./overview-cards";

const colors = ["#b0163f", "#0a6b53", "#2a5885", "#9a5b00", "#767777", "#ba1a1a"];
const retry = (attempt: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && attempt < 1;

const words = {
  en: {
    dashboard: "MODULE OVERVIEW", refresh: "Refresh", records: "records", view: "View records",
    analyze: "Analyze", status: "Status breakdown", stored: "Current stored statuses",
    activity: "Monthly record activity", months: "Last 6 months · Myanmar time",
    created: "New records", updated: "Updated sections", logged: "Access events",
    createdMonth: "created this month", updatedMonth: "updated this month", loggedMonth: "logged this month",
    empty: "No records yet", emptyHint: "Counts and charts will appear as records are added.",
    noRecent: "No activity in this period", noRecentHint: "Older records are still included in the total above.",
    noStatus: "This record type does not have a status field.",
    noAccess: "You do not have access to records in this module.",
    failed: "Some summaries could not be loaded. Available data is still shown.",
    failedChart: "The activity chart could not be loaded.",
    unavailable: "Unavailable", denied: "No access", retry: "Try again",
    updatedAt: "Last fetched", all: "All records",
    countNote: "Cards show record counts, not monetary totals. Monthly activity uses record creation time.",
    settingsNote: "Setting activity uses each section's latest update time, not an edit history. Active Aqara hubs are enabled in the registry. This count uses saved status.",
    storedNote: "Statuses are saved values; expiry and overdue rules may be shown separately on the detail pages.",
  },
  mm: {
    dashboard: "ကဏ္ဍအကျဉ်းချုပ်", refresh: "ပြန်လည်ရယူရန်", records: "မှတ်တမ်း", view: "စာရင်းကြည့်ရန်",
    analyze: "ခွဲခြမ်းကြည့်ရန်", status: "အခြေအနေအလိုက်", stored: "လက်ရှိသိမ်းထားသော အခြေအနေများ",
    activity: "လစဉ်မှတ်တမ်းအရေအတွက်", months: "နောက်ဆုံး ၆ လ · မြန်မာစံတော်ချိန်",
    created: "မှတ်တမ်းအသစ်များ", updated: "ပြင်ဆင်ထားသောကဏ္ဍများ", logged: "ဝင်ရောက်မှုမှတ်တမ်းများ",
    createdMonth: "ယခုလတွင် အသစ်ထည့်ထားသည်", updatedMonth: "ယခုလတွင် ပြင်ဆင်ထားသည်", loggedMonth: "ယခုလတွင် မှတ်တမ်းတင်ထားသည်",
    empty: "မှတ်တမ်းမရှိသေးပါ", emptyHint: "မှတ်တမ်းထည့်သွင်းပြီးပါက အရေအတွက်နှင့်ဇယားများ ပေါ်လာပါမည်။",
    noRecent: "ဤကာလအတွင်း မှတ်တမ်းအသစ်မရှိပါ", noRecentHint: "ယခင်မှတ်တမ်းများကို အထက်ပါစုစုပေါင်းတွင် ထည့်တွက်ထားပါသည်။",
    noStatus: "ဤမှတ်တမ်းအမျိုးအစားတွင် အခြေအနေသတ်မှတ်ချက် မရှိပါ။",
    noAccess: "ဤကဏ္ဍ၏ မှတ်တမ်းများကို ကြည့်ရှုခွင့်မရှိပါ။",
    failed: "အကျဉ်းချုပ်အချို့ကို ရယူ၍မရပါ။ ရယူနိုင်သောအချက်အလက်များကို ပြထားပါသည်။",
    failedChart: "လစဉ်ဇယားကို ရယူ၍မရပါ။",
    unavailable: "ရယူ၍မရပါ", denied: "ကြည့်ခွင့်မရှိပါ", retry: "ထပ်မံကြိုးစားရန်",
    updatedAt: "နောက်ဆုံးရယူချိန်", all: "မှတ်တမ်းအားလုံး",
    countNote: "ကတ်များသည် ငွေပမာဏမဟုတ်ဘဲ မှတ်တမ်းအရေအတွက် ဖြစ်သည်။ လစဉ်ဇယားကို မှတ်တမ်းဖန်တီးချိန်အလိုက် ပြထားသည်။",
    settingsNote: "ဆက်တင်ဇယားသည် ကဏ္ဍတစ်ခုစီ၏ နောက်ဆုံးပြင်ဆင်ချိန်ကိုသာ ပြသည်။ Active controller ဆိုသည်မှာ စာရင်းတွင် ဖွင့်ထားခြင်းဖြစ်ပြီး လက်ရှိချိတ်ဆက်နေကြောင်း စစ်ထားခြင်းမဟုတ်ပါ။",
    storedNote: "အခြေအနေများသည် သိမ်းထားသောတန်ဖိုးများဖြစ်သည်။ သက်တမ်းကုန်ခြင်းနှင့် ရက်လွန်ခြင်းကို အသေးစိတ်စာမျက်နှာတွင် သီးခြားပြနိုင်သည်။",
  },
};

const statusLabels: Record<string, string> = {
  Active: "အသုံးပြုဆဲ", Inactive: "အသုံးမပြု", Occupied: "နေထိုင်သူရှိ", Available: "အားလပ်",
  Reserved: "ကြိုတင်မှာထား", "Under Maintenance": "ပြုပြင်နေဆဲ", Pending: "စောင့်ဆိုင်းဆဲ",
  "In Progress": "လုပ်ဆောင်ဆဲ", Completed: "ပြီးစီး", Cancelled: "ပယ်ဖျက်ပြီး",
  Open: "ဖွင့်ထား", Closed: "ပိတ်ပြီး", Paid: "ပေးချေပြီး", Unpaid: "မပေးချေရသေး",
  Approved: "အတည်ပြုပြီး", Rejected: "ငြင်းပယ်ပြီး", "Checked In": "ဝင်ရောက်ပြီး",
  "Checked Out": "ထွက်ခွာပြီး", Draft: "မူကြမ်း", Sent: "ပေးပို့ပြီး", Scheduled: "စီစဉ်ထား",
  Present: "တက်ရောက်", Absent: "ပျက်ကွက်", Late: "နောက်ကျ", Success: "အောင်မြင်",
  Failed: "မအောင်မြင်", Expired: "သက်တမ်းကုန်", Confirmed: "အတည်ပြုပြီး",
};

export function MenuDashboardView({ menu, config, sources, includeElectricity = true }: {
  menu: string; config: MenuDashboard; sources: DashboardSource[]; includeElectricity?: boolean;
}) {
  const { lang, mounted } = useTranslation();
  const t = words[lang];
  const label = (value: DashboardLabel) => value[lang === "mm" ? 1 : 0];
  const statusLabel = (value: string) => lang === "mm" ? statusLabels[value] ?? value : value;
  const format = useMemo(() => new Intl.NumberFormat(lang === "mm" ? "my-MM" : "en-US").format, [lang]);
  const client = useQueryClient();
  const [selected, setSelected] = useState(config.focus ?? sources[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [directorySort, setDirectorySort] = useState<DataTableSort | null>(null);
  const unitQuery = useQuery({ ...unitDirectoryQuery, enabled: menu === "property" && sources.some(source => source.id === "units") });
  const units = { ...unitQuery, rows: unitQuery.data ?? [] };
  const residentQuery = useQuery({ ...menuQueries("residents", { page: 1, size: 100, scope: "directory" }).page, enabled: menu === "residents" && sources.some(source => source.id === "residents") });
  const residents = { ...residentQuery, rows: residentQuery.data?.rows ?? [] };
  const focus = sources.find(source => source.id === selected) ?? sources[0];
  const summaries = useQueries({
    queries: sources.map(source => ({
      queryKey: ["menu-summary", source.url],
      queryFn: () => menuSummary(source.url),
      staleTime: 60_000,
      retry,
    })),
  });
  const detail = useQuery({
    queryKey: ["menu-summary", focus?.url, "trend"],
    queryFn: () => menuSummary(focus!.url, true),
    enabled: !!focus,
    staleTime: 60_000,
    retry,
  });
  const focusIndex = sources.findIndex(source => source.id === focus?.id);
  const summary = detail.data ?? summaries[focusIndex]?.data;
  const busy = summaries.some(query => query.isFetching) || detail.isFetching;
  const lastFetched = summaries.reduce((latest, query) => Math.max(latest, query.dataUpdatedAt), 0);
  const showElectricity = includeElectricity && menu === "billing" && sources.some(source => source.id === "utility-bills");
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["menu-summary"] }),
    ...(showElectricity ? [client.invalidateQueries({ queryKey: electricitySummaryQueryKey })] : []),
  ]);
  const activityLabel = summary?.activity === "updated" ? t.updated : summary?.activity === "logged" ? t.logged : t.created;
  const monthText = (data: DashboardSummary) =>
    data.activity === "updated" ? t.updatedMonth : data.activity === "logged" ? t.loggedMonth : t.createdMonth;
  const errorText = (error: Error | null) => error instanceof ApiError && error.status === 403 ? t.denied : t.unavailable;
  const cards = sources.map((source, index) => {
    const query = summaries[index];
    const data = query.data;
    const status = data?.statuses[0];
    return {
      id: source.id, href: source.href, label: label(source.label),
      value: query.isPending ? "…" : data ? format(data.total) : "—",
      note: status ? `${statusLabel(status.name)} · ${format(status.value)}` : t.records,
      active: status?.name === "Active" || status?.name === "Success",
      description: data ? `${format(data.thisMonth)} ${monthText(data)}` : query.isPending ? "…" : errorText(query.error),
    };
  });
  const trend = detail.data?.trend.map(item => ({
    ...item, name: dayjs(`${item.month}-01`).format("MMM YY"),
  })) ?? [];
  const create = menu === "property" && sources.some(source => source.id === "buildings")
    ? { href: "/dashboard/buildings/create", label: lang === "mm" ? "အဆောက်အအုံ အသစ်ထည့်ရန်" : "Create Building" }
    : menu === "residents" && sources.some(source => source.id === "residents")
      ? { href: "/dashboard/residents/directory/create", label: lang === "mm" ? "နေထိုင်သူ အသစ်ထည့်ရန်" : "Create Resident" }
      : null;
  const directory = menu === "property" ? units : menu === "residents" ? residents : null;
  const directoryEnabled = menu === "property" ? sources.some(source => source.id === "units") : menu === "residents" && sources.some(source => source.id === "residents");
  const [directoryTab, setDirectoryTab] = useState("");
  const records = directory?.rows ?? [];
  const isUnit = menu === "property";
  const mm = lang === "mm";
  const category = isUnit ? "status" : "residentType";
  const tabs = ["", ...new Set(records.map(row => String(row[category] ?? "")).filter(Boolean))];
  const fields: Record<string, string> = {
    building: mm ? "အဆောက်အအုံ" : "Building",
    ...(isUnit ? { floorName: mm ? "အထပ်" : "Floor", type: mm ? "အခန်းအမျိုးအစား" : "Unit type" }
      : { name: mm ? "အမည်" : "Name", unit: mm ? "အခန်း" : "Unit" }),
    [isUnit ? "unitNumber" : "status"]: isUnit ? (mm ? "အခန်း" : "Unit") : (mm ? "အခြေအနေ" : "Status"),
  };
  const filters = useListFilters(records, fields, () => {}, () => { setSearch(""); setDirectoryTab(""); },
    row => isUnit ? row._raw?.createdAt : row.moveInDate);
  const directoryRows = records.filter(row => (!directoryTab || row[category] === directoryTab) && filters.matches(row)
    && matchesResourceSearch(row, search, ["name", "unitNumber", "unit", "building", "code", "floorName", "type", "residentType", "status"]));
  if (directorySort) directoryRows.sort((a, b) => String(a[directorySort.key] ?? "").localeCompare(String(b[directorySort.key] ?? ""), undefined, { numeric: true, sensitivity: "base" }) * (directorySort.direction === "asc" ? 1 : -1));
  const directoryTitle = menu === "property" ? (lang === "mm" ? "ယူနစ်စာရင်း" : "Unit Directory") : (lang === "mm" ? "နေထိုင်သူစာရင်း" : "Resident Directory");
  const directoryHref = menu === "property" ? "/dashboard/units" : "/dashboard/residents/directory";
  const directoryColumns: DataTableColumn<ResourceRow>[] = [
    { key: "identity", label: menu === "property" ? (lang === "mm" ? "ယူနစ်" : "Unit") : (lang === "mm" ? "နေထိုင်သူ" : "Resident"), sortKey: menu === "property" ? "unitNumber" : "name", render: row => <div className={classes.identity}>{!isUnit && <span className={classes.avatar} aria-hidden="true">{String(row.name ?? "R").slice(0, 2).toUpperCase()}</span>}<div><strong>{menu === "property" ? row.unitNumber : row.name}</strong><small>{menu === "property" ? row.floorName : row.unit}</small></div></div> },
    { key: "building", label: lang === "mm" ? "အဆောက်အအုံ" : "Building", sortKey: "building", render: row => row.building || "—" },
    { key: "type", label: lang === "mm" ? "အမျိုးအစား" : "Type", sortKey: menu === "property" ? "type" : "residentType", render: row => menu === "property" ? row.type : row.residentType },
    { key: "status", label: lang === "mm" ? "အခြေအနေ" : "Status", sortKey: "status", render: row => <ListStatusBadge status={row.status} /> },
    {
      key: "actions", label: mm ? "လုပ်ဆောင်ချက်" : "Action", align: "right",
      render: row => (
        <RecordViewLink href={`${directoryHref}/${encodeURIComponent(row.id)}`}
          record={String((isUnit ? row.unitNumber : row.name) || row.code || row.id)} />
      ),
    },
  ];

  return (
    <Stack gap="md" className={classes.page}>
      <VisitorBreadcrumb />
      <Paper className={classes.hero} radius="lg" p={{ base: "lg", sm: "xl" }}>
        <Group justify="space-between" align="flex-start" gap="lg">
          <Box maw={820}>
            <Group gap="xs" mb="sm">
              <IconLayoutDashboard size={18} />
              <Text size="xs" fw={700} style={{ letterSpacing: 1.5 }}>{t.dashboard}</Text>
            </Group>
            <Title order={1} size="h2" mb="xs">{label(config.title)}</Title>
            <Text size="md" className={classes.heroDescription}>{label(config.description)}</Text>
          </Box>
          <Group gap="xs">
            <Button variant="default" leftSection={<IconRefresh size={16} />} loading={busy} onClick={() => void refresh()}>
              {t.refresh}
            </Button>
            {create && <Button component={Link} href={create.href} color="#b0163f" leftSection={<IconPlus size={16} />}>
              {create.label}
            </Button>}
          </Group>
        </Group>
        {lastFetched > 0 && <Text size="xs" mt="lg" className={classes.heroDescription}>
          {t.updatedAt}: {dayjs(lastFetched).format("DD MMM YYYY, HH:mm")} MMT
        </Text>}
      </Paper>

      {showElectricity && <ElectricityGauges language={lang} linkToRecords liveMeter />}

      {!sources.length ? <Alert color="orange">{t.noAccess}</Alert> : <>
        {summaries.some(query => query.isError) && <Alert color="orange" title={t.failed}>
          <Button size="xs" variant="light" color="orange" mt="xs" onClick={() => void refresh()}>{t.retry}</Button>
        </Alert>}

        <OverviewCards cards={cards} view={t.view} />

        {directory && directoryEnabled && <ResourceListPanel
          title={directoryTitle} search={search} onSearchChange={setSearch} filtersActive={filters.active}
          exportSource={{ rows: directoryRows, columns: [null, isUnit ? ["unitNumber", "floorName"] : ["name", "unit"], "building", isUnit ? "type" : "residentType", "status"] }}
          filterTabs={{
            value: directoryTab, onChange: setDirectoryTab,
            items: tabs.map(value => ({
              value, label: value ? statusLabel(value) : mm ? "အားလုံး" : "All",
              count: value ? records.filter(row => row[category] === value).length : records.length,
            })),
          }}
        >
          {filters.panel}
          <ResponsiveDataTable label={directoryTitle} loading={directory.isLoading} rows={directoryRows.slice(0, 6)} columns={directoryColumns} rowKey={row => row.id}
            serialNumber={{ label: "No." }} sort={directorySort} onSort={key => setDirectorySort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }))}
            message={directory.isLoading ? (lang === "mm" ? "ရယူနေသည်…" : "Loading records…") : directory.isError ? (lang === "mm" ? "ရယူ၍မရပါ။" : "Could not load records.") : directoryRows.length === 0 ? (lang === "mm" ? "မှတ်တမ်း မတွေ့ပါ။" : "No matching records.") : undefined} />
          <div className={classes.directoryFooter}><Text size="xs" c="dimmed">{lang === "mm" ? "ပထမ ၁၀၀ အတွင်း ရှာဖွေပြီး ၆ ခုအထိ ပြထားသည်" : "Showing up to 6 matches from the first 100 records"}</Text><Button component={Link} href={directoryHref} variant="subtle" color="#b0163f" size="compact-sm">{t.view}</Button></div>
        </ResourceListPanel>}

        <Group justify="space-between" align="flex-end">
          <Box>
            <Title order={2} size="h3">{focus && label(focus.label)}</Title>
            <Text size="sm" c="dimmed">{t.months}</Text>
          </Box>
          <Select label={t.analyze} placeholder={t.analyze} aria-label={t.analyze} w={{ base: "100%", sm: 280 }}
            data={sources.map(source => ({ value: source.id, label: label(source.label) }))}
            value={focus?.id ?? null} onChange={value => value && setSelected(value)} allowDeselect={false}
          />
        </Group>

        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Paper className={classes.reportPanel} withBorder radius={12} h="100%">
              <Group justify="space-between" mb="xs">
                <Title order={3} size="h4">{t.activity}</Title>
                <Badge variant="light">{activityLabel}</Badge>
              </Group>
              <Text size="sm" c="dimmed" mb="lg">{menu === "settings" ? t.settingsNote : t.countNote}</Text>
              <Box h={285} role="img" aria-label={`${t.activity}: ${trend.map(item => `${item.name} ${item.value}`).join(", ")}`}>
                {!mounted || detail.isPending ? <Skeleton h="100%" radius="md" /> : detail.isError && !detail.data ? (
                  <Center h="100%"><Stack align="center"><Text c="dimmed">{t.failedChart}</Text><Button variant="light" onClick={() => void detail.refetch()}>{t.retry}</Button></Stack></Center>
                ) : !trend.some(item => item.value > 0) ? (
                  <Center h="100%"><Stack align="center" gap="xs"><IconChartBar size={36} color="var(--mantine-color-dimmed)" /><Text fw={600}>{summary?.total ? t.noRecent : t.empty}</Text><Text size="sm" c="dimmed" ta="center">{summary?.total ? t.noRecentHint : t.emptyHint}</Text></Stack></Center>
                ) : (
                  <DashboardChartContainer>
                    <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--mantine-color-default-border)" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={45} />
                      <Tooltip cursor={{ fill: menu === "billing" ? "var(--mantine-color-apex-light)" : "var(--mantine-color-blue-light)" }} />
                      <Bar dataKey="value" name={activityLabel} fill="#b0163f" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                    </BarChart>
                  </DashboardChartContainer>
                )}
              </Box>
            </Paper>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Paper className={classes.reportPanel} withBorder radius={12} h="100%">
              <Group justify="space-between" mb="xs"><Title order={3} size="h4">{t.status}</Title><IconChartPie size={20} /></Group>
              <Text size="sm" c="dimmed">{t.stored}</Text>
              {!mounted || (!summary && detail.isPending) ? <Skeleton h={285} mt="md" /> : summary?.statuses.length ? <>
                <Box h={200} role="img" aria-label={summary.statuses.map(item => `${statusLabel(item.name)} ${item.value}`).join(", ")}>
                  <DashboardChartContainer>
                    <PieChart>
                      <Pie data={summary.statuses.map(item => ({ ...item, name: statusLabel(item.name) }))}
                        dataKey="value" nameKey="name" innerRadius={55} outerRadius={83} paddingAngle={2} isAnimationActive={false}>
                        {summary.statuses.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </DashboardChartContainer>
                </Box>
                <Stack gap="sm">
                  {summary.statuses.map((item, index) => (
                    <Box key={item.name}>
                      <Group justify="space-between" gap="xs" mb={5}>
                        <Text size="sm">{statusLabel(item.name)}</Text>
                        <Text size="sm" fw={600}>{format(item.value)}</Text>
                      </Group>
                      <Progress value={summary.total ? item.value / summary.total * 100 : 0} color={colors[index % colors.length]} size={5} radius="xl" />
                    </Box>
                  ))}
                </Stack>
              </> : <Center mih={285}><Stack align="center" gap="xs">
                <IconChartPie size={36} color="var(--mantine-color-dimmed)" />
                <Text size="sm" c="dimmed" ta="center">{!summary ? t.unavailable : summary.total ? t.noStatus : t.empty}</Text>
              </Stack></Center>}
              <Text size="sm" c="dimmed" mt="lg">{t.storedNote}</Text>
            </Paper>
          </Grid.Col>
        </Grid>

      </>}
    </Stack>
  );
}
