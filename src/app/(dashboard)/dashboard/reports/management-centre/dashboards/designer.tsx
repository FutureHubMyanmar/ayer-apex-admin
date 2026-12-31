"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActionIcon, Alert, Button, Group, Menu, Modal, Select, Stack, Text, Textarea, Tooltip } from "@mantine/core";
import {
  IconArrowBackUp, IconArrowForwardUp, IconChartBar, IconChartLine, IconCheck, IconCopy, IconDeviceFloppy, IconEdit,
  IconBrowser, IconGripVertical, IconWorld, IconLayoutDashboard, IconList, IconNumber123, IconPlus, IconSettings, IconTextSize, IconTrash, IconX,
} from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { useTranslation } from "@/hooks/useTranslation";
import { appDayjs } from "@/lib/date-time";
import { dashboardPath } from "@/lib/dashboard-builder/permissions";
import { dashboardResources } from "@/lib/dashboard-builder/resources";
import { recordChange, redoChange, undoChange, type History } from "@/lib/dashboard-builder/history";
import { dashboardConfigSchema, type DashboardConfig, type DashboardWidget } from "@/lib/dashboard-builder/schemas";
import {
  changeRow, changeTemplate, dashboardCells, dashboardSlots, defaultRows, editSection, emptyDashboard,
  insertRow, maxColumns, placeComponent,
  templateName, type RowPattern, type Slot, type TemplateId,
} from "@/lib/dashboard-builder/templates";
import { LayoutPicker } from "./layout-picker";
import { RowLayout } from "./row-layout";
import { ComponentDialog } from "./component-dialog";
import { defaultChartColor, Widget, type WidgetData } from "./widget";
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
    appearance: { color: defaultChartColor, showLegend: true, showDataLabels: false, format: "number" as const },
  };
  if (type === "kpi") return { ...common, type, title: "Cash received", sourceKey: "management.monthly", measure: "cash" };
  if (type === "line") return { ...common, type, title: "Daily visitor traffic", sourceKey: "management.visitors", dimension: "day", measures: ["checkIns"] };
  if (type === "table") return { ...common, type, title: "Occupancy by tower", sourceKey: "management.occupancy", dimension: "tower", measures: ["units", "occupied", "available"] };
  return { ...common, type, title: "Billing and collections", sourceKey: "management.monthly", dimension: "month", measures: ["billed", "collected"] };
}

export function NewDashboardButton({ onCreate, disabled, className, label }: {
  onCreate: (id: TemplateId) => void; disabled?: boolean; className?: string; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const mm = useTranslation().lang === "mm";
  return <>
    <Button variant="default" className={className} disabled={disabled} onClick={() => setOpen(true)} leftSection={<IconPlus size={16} />}>
      {label ?? (mm ? "အသစ်" : "New")}
    </Button>
    {open && <LayoutPicker onClose={() => setOpen(false)} onChoose={onCreate} />}
  </>;
}

type Existing = { id: string; revision: number; config: DashboardConfig };
type Props = { userId: string; template: TemplateId; existing?: Existing; close: () => void; month?: string; tower?: string; convertedLayout?: boolean };

export function DashboardDesigner({ userId, template, existing, close, month = appDayjs().format("YYYY-MM"), tower = "", convertedLayout }: Props) {
  const router = useRouter();
  const cache = useQueryClient();
  const mm = useTranslation().lang === "mm";
  const [initial] = useState(existing);
  const [config, setConfig] = useState(() => existing?.config ?? emptyDashboard(template));
  const [history, setHistory] = useState<History<DashboardConfig>>({ past: [], future: [] });
  const [selected, select] = useState(0);
  const [dragged, drag] = useState<number>();
  const [target, highlight] = useState<number>();
  const [component, edit] = useState<DashboardWidget>();
  const [properties, setProperties] = useState(false);
  const [changeLayout, setChangeLayout] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const missingName = submitted && !config.name.trim();
  const nameLabel = mm ? "ဒက်ရှ်ဘုတ်အမည်" : "Dashboard name";
  const current = config.settings.template ?? template;
  const rows = current === "custom" ? config.settings.customRows ?? defaultRows : undefined;
  const slots = dashboardSlots(current, rows);
  const cells = dashboardCells(config.widgets, slots);
  const title = rows ? "Custom dashboard" : templateName(current);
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

  const data = useQuery({
    queryKey: ["designer-preview", userId, existing?.id, initial?.revision, month, tower, current, rows, config.widgets],
    queryFn: ({ signal }) => api<WidgetData>("/api/management-dashboards/" + (existing ? existing.id + "/" : "") + "preview", {
      method: "POST", signal, json: {
        revision: initial?.revision, month, tower,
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
      cache.setQueryData(["dashboard-draft", userId, result.id], (previous: { published?: boolean } | undefined) =>
        ({ ...result, editable: true, published: previous?.published ?? false, config: snapshot }));
      void cache.invalidateQueries({ queryKey: ["my-dashboards", userId] });
      void cache.invalidateQueries({ queryKey: ["dashboard-groups"] });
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

  function insert(type: Kind, target: number) {
    if (!slots[target]) return;
    select(target);
    edit(newComponent(type, slots[target]));
  }

  function position(widget: DashboardWidget, target: number) {
    update(placeComponent(config, target, widget));
    select(target);
  }

  function resizeRow(index: number, pattern: RowPattern | null) {
    const next = changeRow(config, index, pattern);
    if (next === config) return;
    const nextSlots = dashboardSlots("custom", next.settings.customRows);
    const nextCells = dashboardCells(next.widgets, nextSlots);
    const keep = active ? nextCells.findIndex(widget => widget?.id === active.id) : -1;
    const start = nextSlots.findIndex(slot => slot.y === index);
    select(keep >= 0 && active?.layout.y === index ? keep : start >= 0 ? start : nextSlots.length - 1);
    update(next);
  }

  function focusSection(next: DashboardConfig, index: number) {
    if (next === config) return;
    const count = dashboardSlots("custom", next.settings.customRows).length;
    const destination = Math.min(index, count - 1);
    update(next);
    select(destination);
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-designer-section="${destination}"]`)?.focus();
    });
  }

  function addRow(index: number, pattern: RowPattern) {
    if (!rows) return;
    focusSection(insertRow(config, index, pattern), rows.slice(0, index).join("").length);
  }

  function addSection(after: number) {
    if (!rows) return;
    const row = slots[after].y;
    if (rows[row].length === maxColumns) {
      addRow(row + 1, "4");
      return;
    }
    const column = after - rows.slice(0, row).join("").length + 1;
    focusSection(editSection(config, row, column, "insert"), after + 1);
  }

  function endDrag(destination?: number) {
    const widget = dragged === undefined ? undefined : cells[dragged];
    if (widget && destination !== undefined && destination !== dragged && slots[destination]) {
      position(widget, destination);
    }
    drag(undefined);
    highlight(undefined);
  }

  function touchTarget(x: number, y: number) {
    const section = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-designer-section]");
    return section ? Number(section.dataset.designerSection) : undefined;
  }

  return <Stack data-management-dashboard className={styles.designer}>
    <header className={styles.heading}>
      <div className={styles.nameField}>
        <Text size="xs" fw={600} c="dimmed">{mm ? "စီမံခန့်ခွဲမှုစင်တာ" : "Management Center"}</Text>
        <h1 aria-label={config.name.trim() || nameLabel}>
          <input ref={nameInput} id="dashboard-name" className={styles.nameInput}
            autoFocus required maxLength={120} value={config.name} aria-label={nameLabel}
            placeholder={mm ? "ဒက်ရှ်ဘုတ်အမည် ထည့်ပါ" : "Enter dashboard name"}
            aria-invalid={missingName} aria-describedby={missingName ? "dashboard-name-error" : undefined}
            onChange={event => update({ ...config, name: event.currentTarget.value })} />
        </h1>
        {missingName && <Text id="dashboard-name-error" role="alert" size="xs" c="red">
          {mm ? "သိမ်းရန် ဒက်ရှ်ဘုတ်အမည် ထည့်ပါ။" : "Enter a dashboard name to save."}
        </Text>}
      </div>
      <div className={styles.toolbar} role="group" aria-label="Dashboard commands">
        <Group gap={9}>
          <Button variant="default" leftSection={<IconSettings size={17} />} onClick={() => setProperties(true)}>Properties</Button>
          <Button variant="default" leftSection={<IconLayoutDashboard size={17} />} onClick={() => setChangeLayout(true)}>Layout</Button>
          <Button variant="default" leftSection={<IconEdit size={17} />} disabled={!active} onClick={() => edit(active)}>Edit Component</Button>
        </Group>
        <Group gap={9} wrap="nowrap">
          <ActionIcon variant="default" aria-label="Undo" title="Undo" disabled={!history.past.length} onClick={() => travel(undoChange)}><IconArrowBackUp size={18} /></ActionIcon>
          <ActionIcon variant="default" aria-label="Redo" title="Redo" disabled={!history.future.length} onClick={() => travel(redoChange)}><IconArrowForwardUp size={18} /></ActionIcon>
        </Group>
        <Group gap={10} wrap="nowrap">
          <Button variant="default" disabled={busy} leftSection={<IconX size={17} />}
            onClick={() => { if (!dirty || window.confirm("Discard your unsaved changes?")) close(); }}>
            {mm ? "ပိတ်ရန်" : "Close"}
          </Button>
          <Button className={styles.primary} leftSection={<IconDeviceFloppy size={17} />} loading={busy}
            onClick={() => {
              setSubmitted(true);
              if (!config.name.trim()) nameInput.current?.focus();
              else if (valid.success) save.mutate(valid.data);
            }}>
            {mm ? "သိမ်းရန်" : "Save"}
          </Button>
        </Group>
      </div>
    </header>
    {save.error && <Alert color="red">{save.error.message} Your changes are still here.</Alert>}
    {convertedLayout && <Alert color="blue">This dashboard uses an older layout. Components have been arranged in the new layout, which will be saved when you select Save.</Alert>}
    {data.error && <Alert color="red">{data.error.message}</Alert>}
    <section className={styles.canvas} aria-label={title}>
      <Group justify="space-between" mb="md" gap="sm">
        <h2><IconLayoutDashboard size={20} aria-hidden />{title}</h2>
        <Group gap="sm">
          <span className={styles.count} aria-live="polite">
            {slots.length <= 8 && <span className={styles.progress} aria-hidden>{cells.map((cell, i) => <i key={i} data-filled={!!cell} />)}</span>}
            {config.widgets.length} / {slots.length} components
          </span>
          {!rows &&
            <Button variant="default" leftSection={<IconLayoutDashboard size={16} />}
              onClick={() => focusSection(changeTemplate(config, "custom"), selected)}>Customize layout</Button>}
        </Group>
      </Group>
      <div className={styles.grid} data-custom={!!rows} data-dragging={dragged !== undefined}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) highlight(undefined);
        }}>
        {slots.map((slot, index) => {
          const widget = cells[index];
          const dropHere = dragged !== undefined && dragged !== index && target === index;
          return <Fragment key={index}>
            {rows && slot.x === 0 && <div className={styles.rowBar} style={{ "--row-bar": slot.y * 2 + 1 } as CSSProperties}>
              <RowLayout index={slot.y} pattern={rows[slot.y]} total={slots.length}
                occupied={cells.slice(index, index + rows[slot.y].length).filter(Boolean).length}
                  onInsert={addRow} onColumn={() => addSection(index + rows[slot.y].length - 1)}
                onChange={pattern => resizeRow(slot.y, pattern)} />
            </div>}
            <section className={styles.slot} tabIndex={0} aria-label={"Section " + (index + 1)}
              data-designer-section={index} data-drag-source={dragged === index} data-drop={dropHere}
              data-selected={index === selected} style={slotStyle(slot)}
              onFocus={() => select(index)} onClick={() => select(index)}
              onKeyDown={event => {
                if (event.target !== event.currentTarget || event.key !== "Enter") return;
                if (widget) edit(widget); else insert("bar", index);
              }}
              draggable={!!widget}
              onDragStart={event => {
                if (!widget || event.target !== event.currentTarget) return;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", widget.id);
                drag(index);
              }}
              onDragEnd={() => endDrag()}
              onDragOver={event => {
                if (dragged === undefined) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                highlight(index);
              }}
              onDrop={event => { event.preventDefault(); endDrag(index); }}>
              {dropHere && <span className={styles.dropHint}>{widget ? "Swap components" : "Move here"}</span>}
              <div className={styles.slotHeader}>
                <span className={styles.sectionLabel} title={widget ? "Drag to move or swap" : undefined}
                  onPointerDown={event => {
                    if (!widget || event.pointerType === "mouse" || !event.isPrimary) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    drag(index);
                  }}
                  onPointerMove={event => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) highlight(touchTarget(event.clientX, event.clientY));
                  }}
                  onPointerUp={event => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) endDrag(touchTarget(event.clientX, event.clientY));
                  }}
                  onPointerCancel={event => {
                    if (event.pointerType !== "mouse" && event.isPrimary) endDrag();
                  }}>
                  {widget && <IconGripVertical size={15} aria-hidden />}Section {index + 1}
                </span>
                {!widget && <Group gap={6}>
                  {selected === index && <IconCheck size={17} aria-label="Selected" />}
                  {rows && slots.length > 1 && <ActionIcon size="sm" variant="default"
                    title="Remove empty section" aria-label={"Remove empty section " + (index + 1)}
                    onClick={event => {
                      event.stopPropagation();
                      const column = index - rows.slice(0, slot.y).join("").length;
                      focusSection(editSection(config, slot.y, column, "remove"), index);
                    }}><IconTrash size={15} /></ActionIcon>}
                </Group>}
                {widget && <Group gap={2}>
                  <ActionIcon variant="subtle" size="sm" aria-label={"Edit " + widget.title} onClick={() => edit(widget)}><IconEdit size={16} /></ActionIcon>
                  <Menu position="bottom-end" shadow="sm">
                    <Menu.Target><Button variant="subtle" size="compact-xs" disabled={slots.length === 1}>Move</Button></Menu.Target>
                    <Menu.Dropdown className={styles.moveMenu}>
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
                <Group justify="center" gap={9} className={styles.shortcuts}>
                  {components.map(({ type, icon: Icon, label }) => <Tooltip key={type} label={label}>
                    <ActionIcon size="lg" variant="subtle" aria-label={"Add " + label + " to section " + (index + 1)} onClick={() => insert(type, index)}>
                      <Icon size={19} stroke={1.8} />
                    </ActionIcon>
                  </Tooltip>)}
                </Group>
                <Text size="xs" c="dimmed">{mm ? "ထည့်လိုသည့် အမျိုးအစားကို ရွေးပါ" : "Add a component"}</Text>
              </div>}
            </section>
          </Fragment>;
        })}
      </div>
      {rows && <RowLayout index={rows.length} total={slots.length} onChange={pattern => pattern && addRow(rows.length, pattern)} />}
    </section>
    {changeLayout && <LayoutPicker initial={current} count={config.widgets.length} onClose={() => setChangeLayout(false)}
      onChoose={id => { update(changeTemplate(config, id)); select(0); setChangeLayout(false); }} />}
    <Modal opened={properties} onClose={() => setProperties(false)} centered title="Dashboard properties"
      classNames={{ content: styles.dialog, title: styles.dialogTitle }}>
      <Stack>
        <Textarea label="Description" value={config.description} maxLength={500} onChange={event => update({ ...config, description: event.currentTarget.value })} />
        <Select label="Auto refresh" allowDeselect={false} value={String(config.settings.refreshSeconds)}
          data={[0, 30, 60, 300, 900].map(seconds => ({ value: String(seconds), label: seconds ? seconds + " seconds" : "Manual" }))}
          onChange={value => update({ ...config, settings: { ...config.settings, refreshSeconds: Number(value) as DashboardConfig["settings"]["refreshSeconds"] } })} />
        <Group justify="end"><Button className={styles.primary} onClick={() => setProperties(false)}>Done</Button></Group>
      </Stack>
    </Modal>
    {component && <ComponentDialog initial={component} settings={config.settings}
      editing={!!active} onClose={() => edit(undefined)}
      onConfirm={widget => {
        position(widget, selected);
        if (!active) {
          const next = cells.findIndex((cell, i) => !cell && i !== selected);
          if (next >= 0) select(next);
        }
        edit(undefined);
      }} />}
  </Stack>;
}

export function slotStyle(slot: Slot): CSSProperties {
  return { "--slot-start": slot.x + 1, "--slot-width": slot.w, "--slot-row": slot.y + 1, "--slot-height": slot.h } as CSSProperties;
}
