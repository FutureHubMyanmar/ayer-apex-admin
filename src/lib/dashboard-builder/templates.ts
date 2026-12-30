import type { DashboardConfig, DashboardWidget } from "./schemas";

export const templateIds = ["three", "multi", "four-overview", "two", "three-overview", "focus"] as const;
export type TemplateId = typeof templateIds[number];
export type Slot = DashboardWidget["layout"];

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

export function slotIndex(template: TemplateId, layout: Slot) {
  return templates[template].slots.findIndex(slot =>
    slot.x === layout.x && slot.y === layout.y && slot.w === layout.w && slot.h === layout.h);
}

export function changeTemplate(config: DashboardConfig, template: TemplateId): DashboardConfig {
  const { slots } = templates[template];
  if (slots.length < config.widgets.length || config.settings.template === template) return config;
  return { ...config, settings: { ...config.settings, template },
    widgets: config.widgets.map((widget, index) => ({ ...widget, layout: slots[index] })) };
}

// Rebuild in reading order so narrow displays, exports and the desktop grid agree.
export function placeComponent(config: DashboardConfig, target: number, component: DashboardWidget | null): DashboardConfig {
  const template = config.settings.template;
  if (!template) return config;
  const { slots } = templates[template];
  if (!slots[target]) return config;
  const cells = slots.map((_, i) => config.widgets.find(widget => slotIndex(template, widget.layout) === i));
  const previous = component ? cells.findIndex(widget => widget?.id === component.id) : -1;
  if (previous >= 0 && previous !== target) cells[previous] = cells[target];
  cells[target] = component ?? undefined;
  const widgets = cells.flatMap((widget, i) => widget ? [{ ...widget, layout: slots[i] }] : []);
  return { ...config, widgets };
}
