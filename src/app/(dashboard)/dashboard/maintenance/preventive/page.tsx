"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { PageHeading } from "@/components/admin-ui/page-heading";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import Link from "next/link";
import { SimpleGrid,
  ActionIcon, Alert, Anchor, Button, Center, Group, Loader, Paper, Select,
  Stack, Tabs, Text, TextInput, ThemeIcon,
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
      <ActionIcon data-page-action="edit" data-action-resource="preventive-tasks" variant="subtle" color="blue" aria-label={`${t.edit} ${task.equipment}`} onClick={() => crud.openEdit(task)}><IconEdit size={16} /></ActionIcon>
      <ActionIcon data-page-action="delete" data-action-resource="preventive-tasks" variant="subtle" color="red" aria-label={`${t.delete} ${task.equipment}`} onClick={() => crud.confirmDelete(task)}><IconTrash size={16} /></ActionIcon>
    </Group>
  );

  return (
    <Stack gap="lg" className={styles.schedulePage}>
      {crud.modal}
      <PageHeading breadcrumb={<VisitorBreadcrumb />} title={t.title} subtitle={t.subtitle}
        action={<Group gap="xs" justify="flex-end">
            <Anchor component={Link} href="/dashboard/maintenance" size="sm" c="dimmed" className={styles.backLink}>
              <IconChevronLeft size={16} aria-hidden />
              {t.back}
            </Anchor>
            <Button data-page-action="create" data-action-resource="preventive-tasks" leftSection={<IconPlus size={16} />} onClick={() => crud.openCreate(view === "list" ? undefined : { nextDue: toPickerDate(selectedDay) })}>
              {t.add}
            </Button>
        </Group>} />

      <Paper radius="md" withBorder className={styles.schedulePanel}>
        <Tabs value={view} onChange={value => value && setView(value)} color="apex" classNames={{ list: styles.scheduleTabs }}>
          <Tabs.List aria-label={t.viewMode}>
            <Tabs.Tab value="calendar" leftSection={<IconCalendar size={16} aria-hidden />}>{t.calendarView}</Tabs.Tab>
            <Tabs.Tab value="timeline" leftSection={<IconTimeline size={16} aria-hidden />}>{t.timelineView}</Tabs.Tab>
            <Tabs.Tab value="list" leftSection={<IconList size={16} aria-hidden />}>{t.listView}</Tabs.Tab>
          </Tabs.List>
        <Stack gap={0} p={{ base: "sm", sm: "md" }}>
          <ListFilterPanel compactReset
            onReset={() => {
              dateRange.reset();
              setSearchQuery("");
              setLocationFilter(null);
              setStatusFilter(null);
              setListPage(1);
            }}
          >
            <SimpleGrid cols={{ base: 1, xs: 2, xl: 5 }} spacing="xs">
                <TextInput radius="md" label={t.search} placeholder={t.searchPlaceholder} leftSection={<IconSearch size={16} aria-hidden="true" />} value={searchQuery} onChange={(event) => { setSearchQuery(event.currentTarget.value); setListPage(1); }} />
                <Select radius="md" label={t.location} placeholder={t.locationPlaceholder} leftSection={<IconMapPin size={16} aria-hidden="true" />} data={locations} value={locationFilter} onChange={(value) => { setLocationFilter(value); setListPage(1); }} clearable searchable />
                <Select radius="md" label={t.status} placeholder={t.statusPlaceholder} leftSection={<IconFilter size={16} aria-hidden="true" />} data={statuses} value={statusFilter} onChange={(value) => { setStatusFilter(value); setListPage(1); }} clearable />
                <ListDateFields range={dateRange} />
            </SimpleGrid>
          </ListFilterPanel>

          {metadata.isLoading || pageData.isLoading ? (
            <Center mih={240}><Loader /></Center>
          ) : metadata.error || pageData.error ? (
            <Alert color="red" title={t.loadError}>
              <Button variant="light" color="red" size="xs" onClick={() => void Promise.all([metadata.refetch(), pageData.refetch()])}>{t.retry}</Button>
            </Alert>
          ) : (
            <>
              <Tabs.Panel value="calendar">{view === "calendar" && (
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
              )}</Tabs.Panel>
              <Tabs.Panel value="timeline">{view === "timeline" && (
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
              )}</Tabs.Panel>
              <Tabs.Panel value="list">
                <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: ["code", ["equipment", "location"], "frequency", "nextDue", "status"] }}
                  title={t.title} search={searchQuery} showFilters={false} onSearchChange={(value) => { setSearchQuery(value); setListPage(1); }}>
                  <ScheduleList tasks={pageData.rows} total={pageData.total} sort={sort} setSort={setSort} page={listPage} onPageChange={setListPage} labels={t.list} statusColors={STATUS_COLORS} renderActions={taskActions} />
                </ResourceListPanel>
              </Tabs.Panel>
            </>
          )}
        </Stack>
        </Tabs>
      </Paper>
    </Stack>
  );
}
