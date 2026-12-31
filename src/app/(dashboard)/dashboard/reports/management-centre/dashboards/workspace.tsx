"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Menu, Paper, Select, Stack, Text, Textarea, TextInput, Title } from "@mantine/core";
import { IconCopy, IconDeviceFloppy, IconDownload, IconEdit, IconLayoutDashboard, IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { dashboardPath as base, executivePath } from "@/lib/dashboard-builder/permissions";
import { financeDashboardCopy, financeDashboards } from "@/lib/dashboard-builder/report-menu";
import { DashboardSwitcher, usePersonalDashboards, type DashboardNavigation } from "./switcher";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import { dashboardConfigSchema, type DashboardConfig, type DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { reorderWidgets } from "@/lib/dashboard-builder/layout";
import { recordChange, undoChange, redoChange, type History } from "@/lib/dashboard-builder/history";
import { fieldLabel } from "@/lib/dashboard-builder/display";
import { DashboardDesigner, NewDashboardButton, slotStyle } from "./designer";
import { designerConfig, type TemplateId } from "@/lib/dashboard-builder/templates";
import { ComponentFields } from "./component-fields";
import { ComponentDialog } from "./component-dialog";
import { defaultChartColor, Widget, type WidgetData } from "./widget";
import { DashboardMetric } from "../dashboard-metric";
import overview from "../overview.module.css";
import styles from "./workspace.module.css";
import { GroupManager } from "./group-manager";

const presets = [
  { value: "billed-kpi", label: "Billed this period", source: "management.monthly", dimension: "month", measures: ["billed"], type: "kpi" },
  { value: "collected-kpi", label: "Collected on these bills", source: "management.monthly", dimension: "month", measures: ["collected"], type: "kpi" },
  { value: "cash-kpi", label: "Cash received this period", source: "management.monthly", dimension: "month", measures: ["cash"], type: "kpi" },
  { value: "outstanding-kpi", label: "Outstanding balance", source: "management.aging", dimension: "band", measures: ["outstanding"], type: "kpi" },
  { value: "occupancy-kpi", label: "Occupancy today", source: "management.occupancy", dimension: "tower", measures: ["occupied"], type: "kpi" },
  { value: "cash", label: "Monthly cash receipts", source: "management.monthly", dimension: "month", measures: ["cash"], type: "bar" },
  { value: "billing", label: "Monthly billing", source: "management.monthly", dimension: "month", measures: ["billed", "collected"], type: "bar" },
  { value: "occupancy", label: "Current occupancy", source: "management.occupancy", dimension: "tower", measures: ["occupied", "available"], type: "table" },
  { value: "aging", label: "Outstanding by age", source: "management.aging", dimension: "band", measures: ["outstanding"], type: "bar" },
  { value: "visitors", label: "Daily visitor check-ins", source: "management.visitors", dimension: "day", measures: ["checkIns"], type: "bar" },
  { value: "maintenance", label: "Maintenance requests", source: "management.maintenance", dimension: "category", measures: ["open", "completed"], type: "table" },
] as const;

type Loaded = { editable: boolean; published?: boolean; id: string; revision: number; config: DashboardConfig };
function errorMessage(error: unknown) { return error instanceof Error ? error.message : "Something went wrong"; }

type WorkspaceProps = DashboardNavigation & { id: string; startEditing: boolean };

export function DashboardWorkspace(props: WorkspaceProps) {
  if (props.access.personal && financeDashboards.some(report => report.id === props.id)) {
    return <FinanceWorkspace {...props} />;
  }
  return <DashboardView {...props} />;
}

// Existing Finance bookmarks and the dropdown should open the same editable dashboard.
function FinanceWorkspace(props: WorkspaceProps) {
  const { list, reports } = usePersonalDashboards(props.userId, false, props.access);
  if (reports.isLoading || list.isLoading) return <Text p="md">Loading dashboard…</Text>;
  const id = financeDashboardCopy(props.id, list.data ?? [])?.id ?? props.id;
  return <DashboardView key={id} {...props} id={id} />;
}

function DashboardView({ id, userId, access, system, startEditing }: WorkspaceProps) {
  const mm = useTranslation().lang === "mm";
  const router = useRouter();
  const client = useQueryClient();
  const [creating, setCreating] = useState<TemplateId>();
  const [draft, setDraft] = useState<DashboardConfig | null>(null);
  const [choice, setChoice] = useState<string | null>("cash");
  const [pendingWidget, setPendingWidget] = useState<DashboardWidget>();
  const params = useSearchParams();
  const month = params.get("month") || appDayjs().format("YYYY-MM");
  const tower = params.get("tower") ?? "";
  const changeFilter = (key: "month" | "tower", value: string) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    window.history.replaceState(null, "", url);
  };
  const [dragged, setDragged] = useState<number | null>(null);
  const [editing, setEditing] = useState(startEditing);
  const [customizing, setCustomizing] = useState(false);
  const [history, setHistory] = useState<History<DashboardConfig>>({ past: [], future: [] });
  useEffect(() => {
    if (!draft) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);
  const loaded = useQuery({
    queryKey: ["dashboard-draft", userId, id], queryFn: () => api<Loaded>("/api/management-dashboards/" + id),
    retry: false, refetchOnWindowFocus: false,
  });
  const config = draft ?? loaded.data?.config;
  const preview = !editing || !loaded.data?.editable;
  const copy = useMutation({
    mutationFn: () => api<{ id: string }>("/api/management-dashboards/" + id + "/duplicate", { method: "POST" }),
    onSuccess: result => {
      void client.invalidateQueries({ queryKey: ["my-dashboards", userId] });
      router.push(base + "/" + result.id + "?edit=1");
    },
  });
  const save = useMutation({
    mutationFn: (snapshot: DashboardConfig) => api<{ revision: number }>("/api/management-dashboards/" + id, {
      method: "PUT", json: { revision: loaded.data!.revision, config: snapshot },
    }),
    onSuccess: (result, snapshot) => {
      client.setQueryData<Loaded>(["dashboard-draft", userId, id], previous => previous ? { ...previous, revision: result.revision, config: snapshot } : previous);
      setDraft(current => current === snapshot ? null : current);
      void client.invalidateQueries({ queryKey: ["my-dashboards", userId] });
    },
  });
  const { mutate: saveDraft, isPending: saving, isError: saveFailed } = save;
  useEffect(() => {
    if (!draft || !loaded.data || saving || saveFailed || preview || !dashboardConfigSchema.safeParse(draft).success) return;
    const timeout = window.setTimeout(() => saveDraft(draft), 5000);
    return () => window.clearTimeout(timeout);
  }, [draft, loaded.data, saving, saveFailed, saveDraft, preview]);
  const data = useQuery({
    queryKey: ["dashboard-widget-data", userId, id, loaded.data?.revision, month, tower],
    queryFn: ({ signal }) => api<WidgetData>("/api/management-dashboards/" + id + "/data", {
      method: "POST", json: { revision: loaded.data!.revision, month, tower }, signal,
    }),
    enabled: !!loaded.data && !draft && /^\d{4}-(0[1-9]|1[0-2])$/.test(month), retry: false,
    refetchInterval: !draft && config?.settings.refreshSeconds ? config.settings.refreshSeconds * 1000 : false,
    refetchIntervalInBackground: false,
  });
  const previewData = useQuery({
    queryKey: ["dashboard-preview", userId, id, loaded.data?.revision, config, month, tower],
    queryFn: ({ signal }) => api<WidgetData>("/api/management-dashboards/" + id + "/preview", {
      method: "POST", json: { revision: loaded.data!.revision, month, tower, config }, signal,
    }),
    enabled: preview && !!draft && !!loaded.data && !!config && dashboardConfigSchema.safeParse(config).success &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(month),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
  });
  const activeData = preview && draft ? previewData : data;
  const exportReport = useMutation({
    mutationFn: async (format: "csv" | "xlsx") => {
      const response = await fetch("/api/management-dashboards/" + id + "/export", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: loaded.data!.revision, month, tower, format }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error ?? "Unable to export dashboard");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "dashboard-" + month + "." + format;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  const update = (next: DashboardConfig) => {
    if (!config) return;
    setHistory(previous => recordChange(previous, config));
    setDraft(next);
  };
  const undo = () => {
    if (!config) return;
    const result = undoChange(history, config);
    if (result) { setHistory(result.history); setDraft(result.value); }
  };
  const redo = () => {
    if (!config) return;
    const result = redoChange(history, config);
    if (result) { setHistory(result.history); setDraft(result.value); }
  };
  const add = () => {
    if (!config || config.widgets.length >= 30) return;
    const p = presets.find(item => item.value === choice);
    if (!p) return;
    const common = {
      id: crypto.randomUUID(), title: p.label, sourceKey: p.source, useGlobalFilters: true,
      appearance: { color: defaultChartColor, showLegend: true, showDataLabels: false, format: "number" },
      layout: { x: 0, y: config.widgets.length * 4, w: 6, h: 4 },
    } as const;
    const widget: DashboardWidget = p.type === "kpi"
      ? { ...common, type: "kpi", measure: p.measures[0],
        ...(p.value === "outstanding-kpi" ? { aggregation: "sum" as const } : {}),
        ...(p.value === "occupancy-kpi" ? { aggregation: "sum" as const, denominator: "units" } : {}) }
      : { ...common, type: p.type, dimension: p.dimension, measures: [...p.measures] };
    setPendingWidget(widget);
  };
  const addText = () => {
    if (!config || config.widgets.length >= 30) return;
    const widget: DashboardWidget = {
      id: crypto.randomUUID(), type: "text", title: "Section heading", text: "",
      layout: { x: 0, y: config.widgets.length * 4, w: 12, h: 2 },
    };
    setPendingWidget(widget);
  };
  const changeWidget = (index: number, widget: DashboardWidget) => config && update({ ...config, widgets: config.widgets.map((w, i) => i === index ? widget : w) });
  const move = (index: number, step: number) => {
    if (!config) return;
    const target = index + step;
    if (target < 0 || target >= config.widgets.length) return;
    update({ ...config, widgets: reorderWidgets(config.widgets, index, target) });
  };
  const drop = (target: number) => {
    if (!config || dragged === null || dragged === target) return;
    update({ ...config, widgets: reorderWidgets(config.widgets, dragged, target) });
    setDragged(null);
  };
  if (creating && access.create) return <DashboardDesigner userId={userId} template={creating} month={month} tower={tower} close={() => setCreating(undefined)} />;
  if (loaded.isLoading || (loaded.isFetching && !draft && !editing && !customizing)) return <Text p="md">Loading dashboard…</Text>;
  if (loaded.error || !config) return <Alert color="red">{errorMessage(loaded.error)}</Alert>;
  if (customizing && loaded.data?.editable) {
    return <DashboardDesigner userId={userId} template="custom" month={month} tower={tower}
      convertedLayout={!config.settings.template} existing={{ ...loaded.data, config: designerConfig(config) }}
      close={() => setCustomizing(false)} />;
  }
  if (!preview && loaded.data) {
    const editableConfig = designerConfig(config);
    return <DashboardDesigner userId={userId} template={editableConfig.settings.template!}
      convertedLayout={!config.settings.template} existing={{ ...loaded.data, config: editableConfig }} month={month} tower={tower} close={() => setEditing(false)} />;
  }
  const occupancyNote = config.widgets.findIndex(w => "sourceKey" in w && w.sourceKey === "management.occupancy");
  const reportQuery = new URLSearchParams({ month, tower });
  const period = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(month)
    ? appDayjs(month + "-01").format("MMMM YYYY") : "";
  const widgetStyle = ({ layout }: DashboardWidget): CSSProperties => config.settings.template
    ? slotStyle(layout)
    : { "--widget-columns": preview ? layout.w : layout.w > 6 ? 12 : 6 } as CSSProperties;
  const widgetContent = (widget: DashboardWidget) => activeData.isFetching
    ? <Text c="dimmed" size="sm">Loading widget data…</Text>
    : activeData.error ? null : <Widget widget={widget} result={activeData.data?.widgets[widget.id]}
      currency={activeData.data?.currency ?? ""} inlineKpi={preview}
      report={id.startsWith("system-") || id.startsWith("report-")} />;
  return <Stack gap="md" data-management-dashboard={preview || undefined} className={preview ? overview.page : undefined}>
    <DashboardSwitcher userId={userId} system={system} access={access} id={id}
      title={config.name || "Untitled dashboard"} dirty={!!draft}>
      <Group gap={6}>
        {preview && access.share && <GroupManager />}
        {access.create && <>
          <NewDashboardButton onCreate={setCreating} disabled={!!draft} />
          <Button size="sm" variant="default" disabled={!!draft} loading={copy.isPending} onClick={() => copy.mutate()}
            leftSection={<IconCopy size={16} />}>{mm ? "မိတ္တူသိမ်းရန်" : "Save as"}</Button>
        </>}
        {loaded.data?.editable && preview && !config.settings.template &&
          <Button variant="default" disabled={!!draft || saving} leftSection={<IconLayoutDashboard size={16} />}
            onClick={() => setCustomizing(true)}>Customize layout</Button>}
        {loaded.data?.editable && <Button variant="default" disabled={saving || (!preview && !dashboardConfigSchema.safeParse(config).success)}
          leftSection={preview && <IconEdit size={16} />} onClick={() => setEditing(preview)}>
          {preview ? (mm ? "ပြင်ရန်" : "Edit") : (mm ? "ကြိုကြည့်ရန်" : "Preview")}</Button>}
        {!preview && <>
          <Button variant="default" disabled={!history.past.length} onClick={undo}>Undo</Button>
          <Button variant="default" disabled={!history.future.length} onClick={redo}>Redo</Button>
          <Button leftSection={<IconDeviceFloppy size={16} />} onClick={() => save.mutate(config)} loading={saving}
            disabled={!draft || !dashboardConfigSchema.safeParse(config).success}>Save</Button>
        </>}
        {access.export && <Menu position="bottom-end" shadow="md">
          <Menu.Target><Button variant="default" className={preview ? overview.primary : undefined} leftSection={<IconDownload size={16} />} disabled={!!draft} loading={exportReport.isPending}>
            {mm ? "ထုတ်ယူရန်" : "Export"}</Button></Menu.Target>
          <Menu.Dropdown>
            <Menu.Item onClick={() => exportReport.mutate("xlsx")}>Excel (.xlsx)</Menu.Item>
            <Menu.Item onClick={() => exportReport.mutate("csv")}>CSV</Menu.Item>
          </Menu.Dropdown>
        </Menu>}
      </Group>
    </DashboardSwitcher>
    {copy.error && <Alert color="red">{errorMessage(copy.error)}</Alert>}
    {preview ? <>{config.description && <Text>{config.description}</Text>}</> :
      <><TextInput label="Dashboard name" value={config.name} maxLength={120} onChange={e => update({ ...config, name: e.currentTarget.value })} />
        <Textarea label="Description" value={config.description} maxLength={500} onChange={e => update({ ...config, description: e.currentTarget.value })} /></>}
    <Group align="end" className={preview ? `${styles.filters} ${overview.filters}` : styles.filters}>{!preview && <><Select label="Add widget" data={presets.map(p => ({ value: p.value, label: p.label }))} value={choice} onChange={setChoice} />
      <Button onClick={add} disabled={!choice || config.widgets.length >= 30}>Add widget</Button>
      <Button variant="default" onClick={addText} disabled={config.widgets.length >= 30}>Add text</Button></>}
      <TextInput type="month" label={mm ? "အစီရင်ခံလ" : "Reporting month"} value={month} onChange={e => changeFilter("month", e.currentTarget.value)} max={appDayjs().format("YYYY-MM")} />
      <Select label={mm ? "တာဝါ" : "Tower"} value={tower} allowDeselect={false} onChange={value => changeFilter("tower", value ?? "")}
        data={[{ value: "", label: mm ? "တာဝါအားလုံး" : "All towers" }, ...(activeData.data?.buildings ?? []).map(b => ({ value: b.id, label: b.name }))]} />
      {!preview && <Select label="Auto refresh" value={String(config.settings.refreshSeconds)} allowDeselect={false}
        data={[{ value: "0", label: "Manual" }, { value: "30", label: "30 seconds" }, { value: "60", label: "1 minute" },
          { value: "300", label: "5 minutes" }, { value: "900", label: "15 minutes" }]}
        onChange={value => {
          const interval = Number(value);
          if (interval === 0 || interval === 30 || interval === 60 || interval === 300 || interval === 900)
            update({ ...config, settings: { ...config.settings, refreshSeconds: interval } });
        }} />}
      <Button variant="default" leftSection={<IconRefresh size={16} />} loading={activeData.isFetching}
        disabled={(!preview && !!draft) || !month} onClick={() => activeData.refetch()}>{mm ? "ပြန်လည်ရယူရန်" : "Refresh all"}</Button>
      {activeData.data && !activeData.error && <Text size="xs" c="dimmed" className={styles.timestamp}>
        {mm ? "နောက်ဆုံးရယူချိန်" : "Updated"} {appDayjs(activeData.data.generatedAt).format("D MMM YYYY, HH:mm")} MMT · {activeData.data.currency}
      </Text>}
    </Group>
    {preview && draft && <Alert>Previewing unsaved changes. Automatic saving resumes when you return to the editor.</Alert>}
    {!preview && draft && <Alert>{dashboardConfigSchema.safeParse(draft).success
      ? saveFailed ? "Automatic saving is paused. Review the error below before saving again."
        : "Changes save automatically after 5 seconds. Save now to refresh widget data."
      : "Complete the dashboard name and widget titles to save your changes."}</Alert>}
    {save.error && <Alert color="red">{errorMessage(save.error)} Your changes are still available.</Alert>}
    {exportReport.error && <Alert color="red">{errorMessage(exportReport.error)}</Alert>}
    {activeData.error && <Alert color="red">{errorMessage(activeData.error)}</Alert>}
    {!config.widgets.length && <Paper withBorder p="xl" ta="center">
      <Text c="dimmed">{preview ? "This dashboard has no widgets." : "Select a widget above to start building your dashboard."}</Text>
    </Paper>}
    <div className={preview ? `${styles.grid} ${overview.grid}` : styles.grid} data-template={config.settings.template}>
      {config.widgets.map((widget, index) => {
        const filters = preview && "sourceKey" in widget && widget.filters?.length
          ? "Filtered summary rows: " + widget.filters.map(filter => fieldLabel(filter.field) + " " + filter.operator + " " + filter.value).join(" AND ")
          : null;
        if (preview && widget.type === "kpi") {
          const note = widget.sourceKey === "management.occupancy" ? "Current, regardless of reporting month"
            : widget.sourceKey === "management.aging" ? "As of the reporting date"
            : widget.sourceKey === "management.monthly" && widget.aggregation === "sum" ? null : period;
          return <DashboardMetric key={widget.id} title={widget.title} measure={widget.measure}
            className={styles.widget} style={widgetStyle(widget)} note={[note, filters].filter(Boolean).join(" · ")}>
            {widgetContent(widget)}
          </DashboardMetric>;
        }
        return <Paper key={widget.id} withBorder p="md" className={styles.widget} style={widgetStyle(widget)}
          onDragOver={event => { if (dragged !== null) event.preventDefault(); }}
          onDrop={event => { event.preventDefault(); drop(index); }}>
          <Stack gap="sm">
            {preview ? <Title order={2} size="h5">{widget.title}</Title> :
              <ComponentFields widget={widget} onChange={next => changeWidget(index, next)} />}
            {!preview && <Group gap="xs"><Button size="compact-xs" variant="default" draggable
                onDragStart={event => { event.dataTransfer.effectAllowed = "move"; setDragged(index); }}
                onDragEnd={() => setDragged(null)} aria-label={"Drag " + widget.title + " to reorder"}>Drag to reorder</Button>
              <Button size="compact-xs" variant="default" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
              <Button size="compact-xs" variant="default" disabled={index === config.widgets.length - 1} onClick={() => move(index, 1)}>Move down</Button>
              <Button size="compact-xs" variant="default" onClick={() => changeWidget(index, { ...widget, layout: { ...widget.layout, x: 0, w: widget.layout.w > 6 ? 6 : 12 } })}>
                {widget.layout.w > 6 ? "Half width" : "Full width"}
              </Button>
              <Button size="compact-xs" variant="default" disabled={config.widgets.length >= 30}
                onClick={() => {
                  const widgets = [...config.widgets];
                  widgets.splice(index + 1, 0, { ...widget, id: crypto.randomUUID() });
                  update({ ...config, widgets });
                }}>Duplicate</Button>
              <Button size="compact-xs" color="red" variant="subtle" onClick={() => update({ ...config, widgets: config.widgets.filter((_, i) => i !== index) })}>Remove</Button></Group>}
            {index === occupancyNote && <Text size="xs">Current occupancy, regardless of reporting month</Text>}
            {filters && <Text size="xs" c="dimmed">{filters}</Text>}
            {widgetContent(widget)}
            {preview && widget.type === "table" && activeData.data?.widgets[widget.id]?.status === "success" && <>
              {widget.sourceKey === "management.aging" &&
                <Link href={executivePath + "/financial?tab=aging&" + reportQuery}>View unpaid bill details</Link>}
              {widget.sourceKey === "management.maintenance" &&
                <Link href={executivePath + "/operational?tab=maintenance&" + reportQuery}>Open maintenance report</Link>}
            </>}
          </Stack>
        </Paper>;
      })}
    </div>
    {pendingWidget && !preview && loaded.data && <ComponentDialog initial={pendingWidget} settings={config.settings}
      onClose={() => setPendingWidget(undefined)}
      onConfirm={widget => {
        update({ ...config, widgets: [...config.widgets, widget] });
        setPendingWidget(undefined);
      }} />}
  </Stack>;
}
