"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import Link from "next/link";
import { SimpleGrid,
  ActionIcon, Alert, Box, Button, Center, Grid, Group, Loader, Paper, Select,
  SegmentedControl, Stack, Text, TextInput, ThemeIcon, Title,
} from "@mantine/core";
import {
  IconCalendar, IconCalendarStats, IconChevronLeft, IconEdit, IconEye, IconFilter, IconList, IconMapPin,
  IconPlus, IconSearch, IconTimeline, IconTrash,
} from "@tabler/icons-react";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";
import { useCrud } from "@/components/crud/use-crud";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";
import { appDayjs, toPickerDate } from "@/lib/date-time";
import { ScheduleList, type ScheduleSort } from "./schedule-list";
import { MonthCalendar } from "@/components/dashboard/month-calendar";
import { ScheduleTimeline } from "./schedule-timeline";
import styles from "@/components/dashboard/schedule.module.css";

const STATUS_COLORS: Record<string, string> = {
  Scheduled: "blue",
  Upcoming: "cyan",
  Overdue: "red",
  Completed: "green",
  Cancelled: "gray",
};

const translations = {
  en: {
    title: "Preventive Schedule",
    subtitle: "Plan and schedule regular maintenance for property facilities.",
    back: "Back to Maintenance",
    add: "Add New",
    search: "Search Equipment",
    searchPlaceholder: "Search by ID or equipment",
    location: "Location",
    locationPlaceholder: "All locations",
    status: "Status",
    statusPlaceholder: "All statuses",
    viewMode: "Schedule view",
    calendarView: "Calendar",
    timelineView: "Timeline",
    listView: "List",
    calendar: "Preventive maintenance calendar",
    today: "Today",
    month: "Calendar month",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    taskCount: (count: number) => `${count} ${count === 1 ? "task" : "tasks"}`,
    more: (count: number) => `+${count} more`,
    emptyDay: "No tasks due on this day.",
    emptyMonth: "No matching tasks this month.",
    jump: (month: string) => `View ${month}`,
    loadError: "Could not load preventive maintenance tasks.",
    retry: "Retry",
    view: "View",
    edit: "Edit",
    delete: "Delete",
    timeline: {
      title: "Preventive maintenance timeline",
      date: "Choose timeline date",
      previous: "Previous week",
      next: "Next week",
      equipment: "Equipment & Location",
      empty: "No matching tasks this week.",
    },
    list: {
      code: "PM ID",
      equipment: "Equipment & Location",
      frequency: "Frequency",
      nextDue: "Next Due Date",
      status: "Status",
      actions: "Actions",
      empty: "No matching tasks.",
      showing: (first: number, last: number, total: number) => `Showing ${first}–${last} of ${total} tasks`,
    },
  },
  mm: {
    title: "ကြိုတင်ထိန်းသိမ်းမှုအချိန်ဇယား",
    subtitle: "အဆောက်အဦးအသုံးအဆောင်များအတွက် ပုံမှန်ပြုပြင်ထိန်းသိမ်းမှုများကို စီစဉ်ပြီး အချိန်ဇယားဆွဲပါ။",
    back: "ပြုပြင်ထိန်းသိမ်းမှုသို့ ပြန်ရန်",
    add: "အသစ်ထည့်ရန်",
    search: "စက်ကိရိယာ ရှာရန်",
    searchPlaceholder: "ID သို့မဟုတ် စက်ကိရိယာအမည်",
    location: "တည်နေရာ",
    locationPlaceholder: "အားလုံး",
    status: "အခြေအနေ",
    statusPlaceholder: "အားလုံး",
    viewMode: "အချိန်ဇယား ပြသပုံ",
    calendarView: "ပြက္ခဒိန်",
    timelineView: "အချိန်တန်း",
    listView: "စာရင်း",
    calendar: "ကြိုတင်ထိန်းသိမ်းမှု ပြက္ခဒိန်",
    today: "ယနေ့",
    month: "ပြက္ခဒိန်လ",
    previousMonth: "ယခင်လ",
    nextMonth: "နောက်လ",
    taskCount: (count: number) => `လုပ်ငန်း ${count} ခု`,
    more: (count: number) => `နောက်ထပ် ${count} ခု`,
    emptyDay: "ဒီရက်အတွက် လုပ်ငန်းမရှိပါ။",
    emptyMonth: "ဒီလအတွက် ကိုက်ညီသည့် လုပ်ငန်းမရှိပါ။",
    jump: (month: string) => `${month} ကို ကြည့်ရန်`,
    loadError: "ကြိုတင်ထိန်းသိမ်းမှု လုပ်ငန်းများကို ဖွင့်၍မရပါ။",
    retry: "ပြန်ကြိုးစားရန်",
    view: "ကြည့်ရန်",
    edit: "ပြင်ရန်",
    delete: "ဖျက်ရန်",
    timeline: {
      title: "ကြိုတင်ထိန်းသိမ်းမှု အချိန်တန်း",
      date: "အချိန်တန်းအတွက် ရက်ရွေးရန်",
      previous: "ယခင်အပတ်",
      next: "နောက်အပတ်",
      equipment: "စက်ကိရိယာနှင့် တည်နေရာ",
      empty: "ဒီအပတ်အတွက် ကိုက်ညီသည့် လုပ်ငန်းမရှိပါ။",
    },
    list: {
      code: "PM ID",
      equipment: "စက်ကိရိယာနှင့် တည်နေရာ",
      frequency: "ကြိမ်နှုန်း",
      nextDue: "နောက်တစ်ကြိမ် ဆောင်ရွက်ရမည့်ရက်",
      status: "အခြေအနေ",
      actions: "လုပ်ဆောင်ချက်များ",
      empty: "ကိုက်ညီသည့် လုပ်ငန်းမရှိပါ။",
      showing: (first: number, last: number, total: number) => `လုပ်ငန်း ${total} ခုအနက် ${first}–${last} ခု`,
    },
  },
};

const taskHref = (task: ResourceRow) => `/dashboard/maintenance/preventive/${task.id}`;

export default function PreventiveMaintenancePage() {
  const [view, setView] = useState("calendar");
  const crud = useCrud("preventive-tasks", undefined, false);
  const metadata = useMenuMetadata("preventive-tasks");
  const available = metadata.rows;
  const { lang } = useTranslation();
  const t = translations[lang === "mm" ? "mm" : "en"];
  const locale = lang === "mm" ? "my" : "en";
  const today = appDayjs().format("YYYY-MM-DD");
  const [listPage, setListPage] = useState(1);
  const dateRange = useListDateRange(setListPage);
  const [selectedDay, setSelectedDay] = useState(today);
  const [locationFilter, setLocationFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const locations = Array.from(new Set<string>(available.map((task) => task.location))).sort();
  const statuses = Array.from(new Set<string>([...Object.keys(STATUS_COLORS), ...available.map((task) => task.status)]));
  const search = searchQuery.trim().toLowerCase();
  const filteredTasks = available.filter((task) => dateRange.matches(task.nextDue) && (
    (!locationFilter || task.location === locationFilter) &&
    (!statusFilter || task.status === statusFilter) &&
    (task.equipment.toLowerCase().includes(search) || task.code?.toLowerCase().includes(search))
  ));

  const [sort, setSort] = useState<ScheduleSort>(null);
  const pageData = useMenuPage("preventive-tasks", { page: listPage, search, sort,
    start: dateRange.startDate, end: dateRange.endDate, filters: { location: locationFilter, status: statusFilter } }, view === "list");

  const taskActions = (task: ResourceRow, includeView = true) => (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      {includeView && <ActionIcon component={Link} href={taskHref(task)} variant="subtle" color="gray" aria-label={`${t.view} ${task.equipment}`}><IconEye size={16} /></ActionIcon>}
      <ActionIcon variant="subtle" color="blue" aria-label={`${t.edit} ${task.equipment}`} onClick={() => crud.openEdit(task)}><IconEdit size={16} /></ActionIcon>
      <ActionIcon variant="subtle" color="red" aria-label={`${t.delete} ${task.equipment}`} onClick={() => crud.confirmDelete(task)}><IconTrash size={16} /></ActionIcon>
    </Group>
  );

  return (
    <Stack gap="lg" p={{ base: "sm", sm: "md" }} className={styles.schedulePage}>
      <VisitorBreadcrumb />
      {crud.modal}
      <Paper component="header" withBorder radius="lg" className={styles.pageHeader}>
        <Group justify="space-between" gap="lg">
          <Group gap="md" wrap="nowrap" className={styles.pageHeading}>
            <Stack gap={3}>
              <Title order={2} className={styles.pageTitle}>{t.title}</Title>
              <Text c="dimmed" size="sm">{t.subtitle}</Text>
            </Stack>
          </Group>
          <Group gap="xs">
            <Button component={Link} href="/dashboard/maintenance" variant="subtle" leftSection={<IconChevronLeft size={16} />} color="gray">
              {t.back}
            </Button>
            <Button color="#b0163f" radius="md" className={styles.primaryAction} leftSection={<IconPlus size={16} />} onClick={() => crud.openCreate(view === "list" ? undefined : { nextDue: toPickerDate(selectedDay) })}>
              {t.add}
            </Button>
          </Group>
        </Group>
      </Paper>

      <Paper p={{ base: "sm", sm: "lg" }} radius="lg" withBorder className={styles.schedulePanel}>
        <Stack gap={0}>
          <Group className={styles.viewBar} mb={20}>
            <SegmentedControl
              role="radiogroup"
              aria-label={t.viewMode}
              value={view}
              onChange={setView}
              radius="md"
              classNames={{ root: styles.viewSwitch, indicator: styles.viewIndicator, label: styles.viewLabel }}
              data={[
                { value: "calendar", label: <Group justify="center" gap={6} wrap="nowrap"><IconCalendar size={16} aria-hidden="true" />{t.calendarView}</Group> },
                { value: "timeline", label: <Group justify="center" gap={6} wrap="nowrap"><IconTimeline size={16} aria-hidden="true" />{t.timelineView}</Group> },
                { value: "list", label: <Group justify="center" gap={6} wrap="nowrap"><IconList size={16} aria-hidden="true" />{t.listView}</Group> },
              ]}
            />
          </Group>

          <ListFilterPanel
            onReset={() => {
              dateRange.reset();
              setSearchQuery("");
              setLocationFilter(null);
              setStatusFilter(null);
              setListPage(1);
            }}
          >
            <Grid gutter={{ base: "xs", sm: "md" }}>
              <Grid.Col span={{ base: 12, md: 4 }}>
                <TextInput radius="md" label={t.search} placeholder={t.searchPlaceholder} leftSection={<IconSearch size={16} aria-hidden="true" />} value={searchQuery} onChange={(event) => { setSearchQuery(event.currentTarget.value); setListPage(1); }} />
              </Grid.Col>
              <Grid.Col span={{ base: 6, md: 4 }}>
                <Select radius="md" label={t.location} placeholder={t.locationPlaceholder} leftSection={<IconMapPin size={16} aria-hidden="true" />} data={locations} value={locationFilter} onChange={(value) => { setLocationFilter(value); setListPage(1); }} clearable searchable />
              </Grid.Col>
              <Grid.Col span={{ base: 6, md: 4 }}>
                <Select radius="md" label={t.status} placeholder={t.statusPlaceholder} leftSection={<IconFilter size={16} aria-hidden="true" />} data={statuses} value={statusFilter} onChange={(value) => { setStatusFilter(value); setListPage(1); }} clearable />
              </Grid.Col>
              <Grid.Col span={12}><SimpleGrid cols={{ base: 1, sm: 2 }}><ListDateFields range={dateRange} /></SimpleGrid></Grid.Col>
            </Grid>
          </ListFilterPanel>

          {metadata.isLoading || pageData.isLoading ? (
            <Center mih={240}><Loader /></Center>
          ) : metadata.error || pageData.error ? (
            <Alert color="red" title={t.loadError}>
              <Button variant="light" color="red" size="xs" onClick={() => void Promise.all([metadata.refetch(), pageData.refetch()])}>{t.retry}</Button>
            </Alert>
          ) : (
            <>
              {view === "calendar" && (
                <MonthCalendar
                  events={filteredTasks.map((task) => ({
                    id: task.id, date: task.nextDue, title: task.equipment, status: task.status, href: taskHref(task), task,
                    description: [task.code, task.location, task.frequency].filter(Boolean).join(" · "),
                    tooltip: `${task.equipment} · ${task.location} · ${task.status}`,
                  }))}
                  today={today}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                  locale={locale}
                  labels={{ ...t, eventCount: t.taskCount }}
                  statusColors={STATUS_COLORS}
                  agendaId="preventive-day-tasks"
                  renderActions={({ task }) => taskActions(task)}
                />
              )}
              {view === "timeline" && (
                <ScheduleTimeline
                  tasks={filteredTasks}
                  today={today}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                  locale={locale}
                  labels={{ ...t.timeline, today: t.today, jump: t.jump }}
                  statusColors={STATUS_COLORS}
                  taskHref={taskHref}
                  renderActions={(task) => taskActions(task, false)}
                />
              )}
              <Box display={view === "list" ? undefined : "none"}>
                <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: ["code", ["equipment", "location"], "frequency", "nextDue", "status"] }}
                  title={t.title} search={searchQuery} showFilters={false} onSearchChange={(value) => { setSearchQuery(value); setListPage(1); }}>
                  <ScheduleList tasks={pageData.rows} total={pageData.total} sort={sort} setSort={setSort} page={listPage} onPageChange={setListPage} labels={t.list} statusColors={STATUS_COLORS} renderActions={taskActions} />
                </ResourceListPanel>
              </Box>
            </>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
