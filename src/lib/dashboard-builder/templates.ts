import type { DashboardConfig, DashboardWidget } from "./schemas";

export const templateIds = ["custom", "three", "multi", "four-overview", "two", "three-overview", "focus"] as const;
export type TemplateId = typeof templateIds[number];
export type Slot = DashboardWidget["layout"];

// Digits are relative widths. Every pattern divides evenly into the 12-track grid.
export const rowPatterns = ["4", "22", "31", "13", "111", "211", "121", "112", "1111", "32223", "111111"] as const;
export type RowPattern = typeof rowPatterns[number];
const columnPatterns: readonly RowPattern[] = ["4", "22", "111", "1111", "32223", "111111"];
export const maxColumns = columnPatterns.length;
export const defaultRows: readonly RowPattern[] = ["1111", "1111"];
export const maxSections = 30;

function customSlots(rows: readonly RowPattern[]) {
  return rows.flatMap((pattern, y) => {
    const weights = Array.from(pattern, Number);
    const unit = 12 / weights.reduce((sum, weight) => sum + weight, 0);
    return row(y, ...weights.map(width => width * unit));
  });
}

function row(y: number, ...widths: number[]): Slot[] {
  let x = 0;
  return widths.map(w => {
    const slot = { x, y, w, h: 1 };
    x += w;
    return slot;
  });
}

type Template = { columns: number; name: string; description: string; slots: Slot[] };
export const templates: Record<TemplateId, Template> = {
  custom: {
    columns: 4, name: "Custom", description: "Start with four columns. Add sections, insert rows and choose up to six columns per row.",
    slots: customSlots(defaultRows),
  },
  three: {
    columns: 3, name: "Regular", description: "Compare six components in two rows of equal width.",
    slots: [...row(0, 4, 4, 4), ...row(1, 4, 4, 4)],
  },
  multi: {
    columns: 3, name: "Multi-Focused", description: "Highlight a central chart above two wider components.",
    slots: [...row(0, 3, 6, 3), ...row(1, 6, 6)],
  },
  "four-overview": {
    columns: 4, name: "Overview", description: "Place four indicators above a full-width chart or list.",
    slots: [...row(0, 3, 3, 3, 3), ...row(1, 12)],
  },
  two: {
    columns: 2, name: "Regular", description: "Give four charts or lists equal space in two columns.",
    slots: [...row(0, 6, 6), ...row(1, 6, 6)],
  },
  "three-overview": {
    columns: 3, name: "Overview", description: "Summarize three metrics above a full-width detail view.",
    slots: [...row(0, 4, 4, 4), ...row(1, 12)],
  },
  focus: {
    columns: 3, name: "Focused", description: "Feature one large component beside four smaller components.",
    slots: [{ x: 0, y: 0, w: 6, h: 2 }, ...row(0, 6, 3, 3).slice(1), ...row(1, 6, 3, 3).slice(1)],
  },
};

export function templateName(id: TemplateId) {
  const { columns, name } = templates[id];
  return columns + "-Column " + name + " Dashboard";
}

export function emptyDashboard(template: TemplateId): DashboardConfig {
  return {
    schemaVersion: 1, name: "", description: "", widgets: [],
    settings: { columns: 12, refreshSeconds: 0, defaultPeriod: "current-month", defaultTowerId: null, showFilters: true, template },
  };
}

export function dashboardSlots(template: TemplateId, rows?: readonly RowPattern[]) {
  return template === "custom" && rows ? customSlots(rows) : templates[template].slots;
}

export function slotIndex(template: TemplateId, layout: Slot, rows?: readonly RowPattern[]) {
  return dashboardSlots(template, rows).findIndex(slot =>
    slot.x === layout.x && slot.y === layout.y && slot.w === layout.w && slot.h === layout.h);
}

export function changeTemplate(config: DashboardConfig, template: TemplateId): DashboardConfig {
  if (config.settings.template === template) return config;
  const settings = { ...config.settings, template };
  delete settings.customRows;
  if (template === "custom" && config.settings.template) {
    const source = config.settings.template;
    const presetRows: Record<Exclude<TemplateId, "custom">, RowPattern[]> = {
      three: ["111", "111"], multi: ["121", "22"], "four-overview": ["1111", "4"],
      two: ["22", "22"], "three-overview": ["111", "4"], focus: ["211", "211"],
    };
    if (source !== "custom") {
      const cells = dashboardCells(config.widgets, templates[source].slots);
      // The tall section of Focus becomes a normal card with an empty section below.
      if (source === "focus") cells.splice(3, 0, undefined);
      return rebuildRows({ ...config, settings }, presetRows[source], cells);
    }
  }
  if (template === "custom" && config.widgets.length > templates.custom.slots.length) {
    settings.customRows = Array.from({ length: Math.ceil(config.widgets.length / 4) },
      (_, i) => i * 4 + 4 > maxSections ? "22" : "1111");
  }
  const slots = dashboardSlots(template, settings.customRows);
  if (slots.length < config.widgets.length) return config;
  return { ...config, settings,
    widgets: config.widgets.map((widget, index) => ({ ...widget, layout: slots[index] })) };
}

// Legacy dashboards use a flowing grid and have no template. Group similarly
// sized widgets in reading order so their relative widths remain recognizable.
export function designerConfig(config: DashboardConfig): DashboardConfig {
  if (config.settings.template) return config;
  const rows: RowPattern[] = [];
  const cells: DashboardWidget[] = [];
  let current: DashboardWidget[] = [];
  let columns = 0;
  const flush = () => {
    if (!current.length) return;
    const patterns: RowPattern[] = ["4", "22", "111", "1111"];
    rows.push(patterns[current.length - 1]);
    cells.push(...current);
    current = [];
  };
  for (const widget of config.widgets) {
    const nextColumns = widget.layout.w > 6 ? 1 : widget.layout.w > 3 ? 2 : 4;
    if (current.length && (nextColumns !== columns || current.length === columns)) flush();
    columns = nextColumns;
    current.push(widget);
  }
  flush();
  if (!rows.length) rows.push("1111", "1111");
  const slots = dashboardSlots("custom", rows);
  return {
    ...config,
    settings: { ...config.settings, template: "custom", customRows: rows },
    widgets: cells.map((widget, index) => ({ ...widget, layout: slots[index] })),
  };
}

// Keep empty sections in the same order as components during structural edits.
function rebuildRows(config: DashboardConfig, rows: RowPattern[], cells: (DashboardWidget | undefined)[]) {
  const slots = customSlots(rows);
  if (!slots.length || slots.length > maxSections || slots.length !== cells.length) return config;
  const widgets = cells.flatMap((widget, i) => widget ? [{ ...widget, layout: slots[i] }] : []);
  return { ...config, settings: { ...config.settings, customRows: rows }, widgets };
}

export function insertRow(config: DashboardConfig, index: number, pattern: RowPattern): DashboardConfig {
  if (config.settings.template !== "custom") return config;
  const rows = [...(config.settings.customRows ?? defaultRows)];
  if (!Number.isInteger(index) || index < 0 || index > rows.length) return config;
  const cells = dashboardCells(config.widgets, customSlots(rows));
  const start = rows.slice(0, index).join("").length;
  rows.splice(index, 0, pattern);
  cells.splice(start, 0, ...Array.from(pattern, () => undefined));
  return rebuildRows(config, rows, cells);
}

export function editSection(config: DashboardConfig, rowIndex: number, column: number, action: "insert" | "remove"): DashboardConfig {
  if (config.settings.template !== "custom") return config;
  const rows = [...(config.settings.customRows ?? defaultRows)];
  const pattern = rows[rowIndex];
  if (!pattern || !Number.isInteger(column) || column < 0 || column > pattern.length) return config;
  const cells = dashboardCells(config.widgets, customSlots(rows));
  const index = rows.slice(0, rowIndex).join("").length + column;
  if (action === "insert") {
    if (pattern.length === maxColumns) return config;
    rows[rowIndex] = columnPatterns[pattern.length];
    cells.splice(index, 0, undefined);
  } else {
    if (column === pattern.length || cells[index]) return config;
    if (pattern.length === 1) rows.splice(rowIndex, 1);
    else rows[rowIndex] = columnPatterns[pattern.length - 2];
    cells.splice(index, 1);
  }
  return rebuildRows(config, rows, cells);
}

// Append at rows.length, resize an existing row, or remove an empty row with null.
export function changeRow(config: DashboardConfig, index: number, pattern: RowPattern | null): DashboardConfig {
  if (config.settings.template !== "custom") return config;
  const rows = [...(config.settings.customRows ?? defaultRows)];
  if (!Number.isInteger(index) || index < 0 || index > rows.length || rows[index] === pattern) return config;
  if (index === rows.length) return pattern ? insertRow(config, index, pattern) : config;
  const cells = dashboardCells(config.widgets, customSlots(rows));
  const start = rows.slice(0, index).join("").length;
  const sections = cells.splice(start, rows[index].length);
  const size = pattern?.length ?? 0;
  while (sections.length > size) {
    const gap = sections.lastIndexOf(undefined);
    if (gap < 0) return config;
    sections.splice(gap, 1);
  }
  while (sections.length < size) sections.push(undefined);
  cells.splice(start, 0, ...sections);
  if (pattern) rows[index] = pattern;
  else rows.splice(index, 1);
  return rebuildRows(config, rows, cells);
}

// Rebuild in reading order so narrow displays, exports and the desktop grid agree.
export function placeComponent(config: DashboardConfig, target: number, component: DashboardWidget | null): DashboardConfig {
  const template = config.settings.template;
  if (!template) return config;
  const slots = dashboardSlots(template, config.settings.customRows);
  if (!slots[target]) return config;
  const cells = dashboardCells(config.widgets, slots);
  const previous = component ? cells.findIndex(widget => widget?.id === component.id) : -1;
  if (previous >= 0 && previous !== target) cells[previous] = cells[target];
  cells[target] = component ?? undefined;
  const widgets = cells.flatMap((widget, i) => widget ? [{ ...widget, layout: slots[i] }] : []);
  return { ...config, widgets };
}

export function dashboardCells(widgets: DashboardWidget[], slots: Slot[]) {
  return slots.map(slot => widgets.find(({ layout }) => layout.x === slot.x && layout.y === slot.y));
}
