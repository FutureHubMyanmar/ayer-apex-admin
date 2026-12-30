"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActionIcon, Alert, Button, Group, Menu, Modal, Select, Stack, Text, Textarea, TextInput, Tooltip } from "@mantine/core";
import {
  IconArrowBackUp, IconArrowForwardUp, IconChartBar, IconChartLine, IconCopy, IconDeviceFloppy, IconEdit,
  IconBrowser, IconWorld, IconLayoutDashboard, IconList, IconNumber123, IconPlus, IconSettings, IconTextSize, IconTrash, IconX,
} from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useTranslation } from "@/hooks/useTranslation";
import { appDayjs } from "@/lib/date-time";
import { dashboardPath } from "@/lib/dashboard-builder/permissions";
import { dashboardResources } from "@/lib/dashboard-builder/resources";
import { recordChange, redoChange, undoChange, type History } from "@/lib/dashboard-builder/history";
import { dashboardConfigSchema, type DashboardConfig, type DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { changeTemplate, emptyDashboard, placeComponent, slotIndex, templateName, templates, type Slot, type TemplateId } from "@/lib/dashboard-builder/templates";
import { LayoutPicker } from "./layout-picker";
import { ComponentFields } from "./component-fields";
import { Widget, type WidgetData } from "./widget";
import styles from "./designer.module.css";

const components = [
  { type: "bar", label: "Chart", icon: IconChartBar },
  { type: "table", label: "List", icon: IconList },
  { type: "image", label: "Web Resource", icon: IconWorld },
  { type: "line", label: "Timeline", icon: IconChartLine },
  { type: "iframe", label: "IFrame", icon: IconBrowser },
  { type: "kpi", label: "KPI", icon: IconNumber123 },
  { type: "text", label: "Text", icon: IconTextSize },
] as const;

type Kind = typeof components[number]["type"];

function newComponent(type: Kind, layout: Slot): DashboardWidget {
  const id = crypto.randomUUID();
  if (type === "image" || type === "iframe") {
    return { id, layout, type: "resource", display: type, resource: "unit07", title: dashboardResources.unit07.title };
  }
  if (type === "text") return { id, layout, type, title: "Notes", text: "" };
  const common = {
    id, layout, useGlobalFilters: true,
    appearance: { color: "#3474c5", showLegend: true, showDataLabels: false, format: "number" as const },
  };
  if (type === "kpi") return { ...common, type, title: "Cash received", sourceKey: "management.monthly", measure: "cash" };
  if (type === "line") return { ...common, type, title: "Daily visitor traffic", sourceKey: "management.visitors", dimension: "day", measures: ["checkIns"] };
  if (type === "table") return { ...common, type, title: "Occupancy by tower", sourceKey: "management.occupancy", dimension: "tower", measures: ["units", "occupied", "available"] };
  return { ...common, type, title: "Billing and collections", sourceKey: "management.monthly", dimension: "month", measures: ["billed", "collected"] };
}

export function NewDashboardButton({ onCreate, disabled }: { onCreate: (id: TemplateId) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const mm = useTranslation().lang === "mm";
  return <>
    <Button variant="default" disabled={disabled} onClick={() => setOpen(true)} leftSection={<IconPlus size={16} />}>
      {mm ? "အသစ်" : "New"}
    </Button>
    {open && <LayoutPicker onClose={() => setOpen(false)} onChoose={onCreate} />}
  </>;
}

type Existing = { id: string; revision: number; config: DashboardConfig };
type Props = { userId: string; template: TemplateId; existing?: Existing; close: () => void };

export function DashboardDesigner({ userId, template, existing, close }: Props) {
  const router = useRouter();
  const cache = useQueryClient();
  const mm = useTranslation().lang === "mm";
  const [initial] = useState(existing);
  const [config, setConfig] = useState(() => existing?.config ?? emptyDashboard(template));
  const [history, setHistory] = useState<History<DashboardConfig>>({ past: [], future: [] });
  const [selected, select] = useState(0);
  const [dragged, drag] = useState<DashboardWidget>();
  const [component, edit] = useState<DashboardWidget>();
  const [properties, setProperties] = useState(false);
  const [changeLayout, setChangeLayout] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const current = config.settings.template ?? template;
  const slots = templates[current].slots;
  const cells = slots.map((_, index) => config.widgets.find(widget => slotIndex(current, widget.layout) === index));
  const active = cells[selected];
  const empty = cells.findIndex(widget => !widget);
  const valid = dashboardConfigSchema.safeParse(config);
  const dirty = history.past.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const month = appDayjs().format("YYYY-MM");
  const data = useQuery({
    queryKey: ["designer-preview", userId, existing?.id, initial?.revision, month, config.widgets],
    queryFn: ({ signal }) => api<WidgetData>("/api/management-dashboards/" + (existing ? existing.id + "/" : "") + "preview", {
      method: "POST", signal, json: {
        revision: initial?.revision, month, tower: "",
        config: { ...config, name: config.name.trim() || "Preview" },
      },
    }),
    enabled: config.widgets.some(widget => "sourceKey" in widget),
    gcTime: 0, refetchOnWindowFocus: false, retry: false,
  });
  const save = useMutation({
    mutationFn: (snapshot: DashboardConfig) => api<{ id: string; revision: number }>(
      "/api/management-dashboards" + (existing ? "/" + existing.id : ""),
      initial ? { method: "PUT", json: { revision: initial.revision, config: snapshot } } : { method: "POST", json: snapshot }),
    onSuccess: (result, snapshot) => {
      cache.setQueryData(["dashboard-draft", userId, result.id], { ...result, editable: true, config: snapshot });
      void cache.invalidateQueries({ queryKey: ["my-dashboards", userId] });
      if (existing) close();
      else router.push(dashboardPath + "/" + result.id);
    },
  });
  const busy = save.isPending || save.isSuccess;

  function update(next: DashboardConfig) {
    if (next === config) return;
    setHistory(recordChange(history, config));
    setConfig(next);
  }

  function travel(step: typeof undoChange | typeof redoChange) {
    const result = step(history, config);
    if (result) { setHistory(result.history); setConfig(result.value); select(0); }
  }

  function insert(type: Kind, target = active ? empty : selected) {
    if (!slots[target]) return;
    select(target);
    edit(newComponent(type, slots[target]));
  }

  function position(widget: DashboardWidget, target: number) {
    update(placeComponent(config, target, widget));
    select(target);
  }

  const candidate = component && placeComponent(config, selected, component);
  const validComponent = candidate && dashboardConfigSchema.safeParse({ ...candidate, name: "Preview" }).success;
  return <Stack gap="md" className={styles.designer}>
    <div className={styles.toolbar} role="group" aria-label="Dashboard commands">
      <Button size="compact-sm" leftSection={<IconDeviceFloppy size={17} />} loading={busy}
        onClick={() => { setSubmitted(true); if (valid.success) save.mutate(valid.data); }}>
        {mm ? "သိမ်းရန်" : "Save"}
      </Button>
      <Button variant="subtle" size="compact-sm" disabled={busy} leftSection={<IconX size={17} />}
        onClick={() => { if (!dirty || window.confirm("Discard your unsaved changes?")) close(); }}>
        {mm ? "ပိတ်ရန်" : "Close"}
      </Button>
      <Button variant="subtle" size="compact-sm" leftSection={<IconSettings size={17} />} onClick={() => setProperties(true)}>Properties</Button>
      <Button variant="subtle" size="compact-sm" leftSection={<IconLayoutDashboard size={17} />} onClick={() => setChangeLayout(true)}>Layout</Button>
      <Button variant="subtle" size="compact-sm" leftSection={<IconEdit size={17} />} disabled={!active} onClick={() => edit(active)}>Edit Component</Button>
      <span className={styles.divider} />
      {components.map(({ type, icon: Icon, label }) => <Button variant="subtle" size="compact-sm" key={type} disabled={empty < 0}
        leftSection={<Icon size={17} />} onClick={() => insert(type)}>{label}</Button>)}
      <span className={styles.divider} />
      <ActionIcon variant="subtle" aria-label="Undo" title="Undo" disabled={!history.past.length} onClick={() => travel(undoChange)}><IconArrowBackUp size={18} /></ActionIcon>
      <ActionIcon variant="subtle" aria-label="Redo" title="Redo" disabled={!history.future.length} onClick={() => travel(redoChange)}><IconArrowForwardUp size={18} /></ActionIcon>
    </div>
    <div className={styles.nameRow}>
      <label htmlFor="dashboard-name">{mm ? "အမည်" : "Name"} <span>*</span></label>
      <TextInput id="dashboard-name" autoFocus required maxLength={120} value={config.name} placeholder="Enter a dashboard name"
        onChange={event => update({ ...config, name: event.currentTarget.value })}
        error={submitted && !config.name.trim() ? "Enter a dashboard name to save." : undefined} />
    </div>
    {save.error && <Alert color="red">{save.error.message} Your changes are still here.</Alert>}
    {data.error && <Alert color="red">{data.error.message}</Alert>}
    <section className={styles.canvas} aria-label={templateName(current)}>
      <Group justify="space-between" mb="sm">
        <Text size="sm" fw={600}>{templateName(current)}</Text>
        <Text c="dimmed" size="xs">{config.widgets.length} / {slots.length} components</Text>
      </Group>
      <div className={styles.grid}>
        {slots.map((slot, index) => {
          const widget = cells[index];
          return <section key={index} className={styles.slot} tabIndex={0} aria-label={"Section " + (index + 1)}
            data-selected={index === selected} style={slotStyle(slot)}
            onFocus={() => select(index)} onClick={() => select(index)}
            onKeyDown={event => {
              if (event.target !== event.currentTarget || event.key !== "Enter") return;
              if (widget) edit(widget); else insert("bar", index);
            }}
            onDragOver={event => { if (dragged) event.preventDefault(); }}
            onDrop={event => { event.preventDefault(); if (dragged) position(dragged, index); drag(undefined); }}>
            <div className={styles.slotHeader}>
              <span>Section {index + 1}</span>
              {widget && <Group gap={2}>
                <ActionIcon variant="subtle" size="sm" aria-label={"Edit " + widget.title} onClick={() => edit(widget)}><IconEdit size={16} /></ActionIcon>
                <Menu position="bottom-end" shadow="sm">
                  <Menu.Target><Button variant="subtle" size="compact-xs" draggable onDragEnd={() => drag(undefined)}
                    onDragStart={event => { event.dataTransfer.setData("text/plain", widget.id); drag(widget); }}>Move</Button></Menu.Target>
                  <Menu.Dropdown>
                    {cells.map((other, i) => i !== index && <Menu.Item key={i} onClick={event => { event.stopPropagation(); position(widget, i); }}>
                      {other ? "Swap with" : "Move to"} section {i + 1}
                    </Menu.Item>)}
                  </Menu.Dropdown>
                </Menu>
                <ActionIcon variant="subtle" size="sm" aria-label="Duplicate component" disabled={empty < 0}
                  onClick={event => { event.stopPropagation(); position({ ...widget, id: crypto.randomUUID() }, empty); }}><IconCopy size={16} /></ActionIcon>
                <ActionIcon color="red" variant="subtle" size="sm" aria-label={"Remove " + widget.title}
                  onClick={() => update(placeComponent(config, index, null))}><IconTrash size={16} /></ActionIcon>
              </Group>}
            </div>
            {widget ? <Stack gap="sm" className={styles.content}>
              <Text fw={600} size="sm">{widget.title}</Text>
              {"sourceKey" in widget && data.isFetching ? <Text c="dimmed" size="sm">Loading…</Text> :
                !data.error || !("sourceKey" in widget) ? <Widget widget={widget} result={data.data?.widgets[widget.id]} currency={data.data?.currency ?? ""} /> : null}
            </Stack> : <div className={styles.empty}>
              <Group justify="center" gap={4}>
                {components.map(({ type, icon: Icon, label }) => <Tooltip key={type} label={label}>
                  <ActionIcon size="lg" variant="subtle" aria-label={"Add " + label + " to section " + (index + 1)} onClick={() => insert(type, index)}>
                    <Icon size={22} stroke={1.65} />
                  </ActionIcon>
                </Tooltip>)}
              </Group>
              <Text size="xs" c="dimmed">{mm ? "ထည့်လိုသည့် အမျိုးအစားကို ရွေးပါ" : "Add a component"}</Text>
            </div>}
          </section>;
        })}
      </div>
    </section>
    {changeLayout && <LayoutPicker initial={current} count={config.widgets.length} onClose={() => setChangeLayout(false)}
      onChoose={id => { update(changeTemplate(config, id)); select(0); setChangeLayout(false); }} />}
    <Modal opened={properties} onClose={() => setProperties(false)} centered title="Dashboard properties">
      <Stack>
        <Textarea label="Description" value={config.description} maxLength={500} onChange={event => update({ ...config, description: event.currentTarget.value })} />
        <Select label="Auto refresh" allowDeselect={false} value={String(config.settings.refreshSeconds)}
          data={[0, 30, 60, 300, 900].map(seconds => ({ value: String(seconds), label: seconds ? seconds + " seconds" : "Manual" }))}
          onChange={value => update({ ...config, settings: { ...config.settings, refreshSeconds: Number(value) as DashboardConfig["settings"]["refreshSeconds"] } })} />
        <Group justify="end"><Button onClick={() => setProperties(false)}>Done</Button></Group>
      </Stack>
    </Modal>
    {component && <Modal opened onClose={() => edit(undefined)} centered size="lg" title={active ? "Edit Component" : "Add Component"}>
      <Stack>
        <ComponentFields widget={component} onChange={edit} />
        <Group justify="end">
          <Button variant="default" onClick={() => edit(undefined)}>Cancel</Button>
          <Button disabled={!validComponent} onClick={() => {
            position(component, selected);
            if (!active) {
              const next = cells.findIndex((cell, i) => !cell && i !== selected);
              if (next >= 0) select(next);
            }
            edit(undefined);
          }}>{active ? "Apply" : "Add"}</Button>
        </Group>
      </Stack>
    </Modal>}
  </Stack>;
}

export function slotStyle(slot: Slot): CSSProperties {
  return { "--slot-start": slot.x + 1, "--slot-width": slot.w, "--slot-row": slot.y + 1, "--slot-height": slot.h } as CSSProperties;
}
