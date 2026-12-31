"use client";

import { Button, Group, MultiSelect, NumberInput, Select, Stack, Switch, Text, Textarea, TextInput } from "@mantine/core";
import type { DashboardWidget, SummaryFilter } from "@/lib/dashboard-builder/schemas";
import { dashboardResources, resourceIds } from "@/lib/dashboard-builder/resources";
import { dashboardCatalog } from "@/lib/dashboard-builder/catalog";
import { compatibleKpiDenominators, fieldLabel, percentageFields } from "@/lib/dashboard-builder/display";

export function ComponentFields({ widget, onChange }: { widget: DashboardWidget; onChange: (widget: DashboardWidget) => void }) {
  return <>
    <TextInput required maxLength={120} label="Widget title" value={widget.title} onChange={e => onChange({ ...widget, title: e.currentTarget.value })} />
    {widget.type === "resource" && <>
      <Select label={widget.display === "iframe" ? "Interactive floor plan" : "Floor plan image"} value={widget.resource}
        allowDeselect={false} data={resourceIds.map(id => ({ value: id, label: dashboardResources[id].title }))}
        onChange={value => {
          const resource = resourceIds.find(id => id === value);
          if (resource) onChange({ ...widget, resource, title: widget.title === dashboardResources[widget.resource].title
            ? dashboardResources[resource].title : widget.title });
        }} />
      <Text size="xs" c="dimmed">Choose from the bundled property resources.</Text>
    </>}
    {widget.type === "text" && <Textarea label="Text" value={widget.text} maxLength={2000}
      onChange={event => onChange({ ...widget, text: event.currentTarget.value })} />}
    {widget.type === "kpi" && <>
      <Group grow align="start">
        <Select label="Data source" value={widget.sourceKey} allowDeselect={false}
          data={Object.entries(dashboardCatalog).map(([value, source]) => ({ value, label: source.label }))}
          onChange={value => {
            if (!value || !(value in dashboardCatalog)) return;
            const key = value as keyof typeof dashboardCatalog;
            onChange({ ...widget, sourceKey: key, measure: dashboardCatalog[key].measures[0], aggregation: "last", denominator: undefined, filters: [] });
          }} />
        <Select label="Value" value={widget.measure} allowDeselect={false}
          data={dashboardCatalog[widget.sourceKey].measures.map(value => ({ value, label: fieldLabel(value) }))}
          onChange={value => value && onChange({ ...widget, measure: value,
            aggregation: percentageFields.has(value) ? "last" : widget.aggregation,
            denominator: widget.denominator && compatibleKpiDenominators(value, [widget.denominator]).length ? widget.denominator : undefined })} />
      </Group>
      <Group grow align="start">
        <Select label="Calculation" value={widget.aggregation ?? "last"} disabled={percentageFields.has(widget.measure)} allowDeselect={false}
          data={[{ value: "last", label: "Latest row" }, { value: "sum", label: "Sum of rows" }]}
          onChange={value => {
            if (value === "last" || value === "sum") onChange({ ...widget, aggregation: value });
          }} />
        <Select label="Divide by (percentage)" value={widget.denominator ?? ""} disabled={percentageFields.has(widget.measure)} allowDeselect={false}
          data={[{ value: "", label: "None" }, ...compatibleKpiDenominators(widget.measure, dashboardCatalog[widget.sourceKey].measures).map(value => ({ value, label: fieldLabel(value) }))]}
          onChange={value => onChange({ ...widget, denominator: value || undefined })} />
      </Group>
      <Text size="xs" c="dimmed">Latest row uses the last row in this data source. Sum adds all rows shown for the selected scope.</Text>
    </>}
    {"sourceKey" in widget && widget.type !== "kpi" && <>
      <Group grow align="start">
        <Select label="Data source" value={widget.sourceKey} allowDeselect={false}
          data={Object.entries(dashboardCatalog).map(([value, source]) => ({ value, label: source.label }))}
          onChange={value => {
            if (!value || !(value in dashboardCatalog)) return;
            const key = value as keyof typeof dashboardCatalog;
            const source = dashboardCatalog[key];
            onChange({ ...widget, sourceKey: key, dimension: source.dimensions[0], measures: [source.measures[0]], filters: [] });
          }} />
        <Select label="Display" value={widget.type} allowDeselect={false}
          data={[{ value: "bar", label: "Bar chart" }, { value: "line", label: "Line chart" }, { value: "donut", label: "Donut chart" }, { value: "table", label: "Table" }]}
          onChange={value => {
            if (value === "bar" || value === "line" || value === "donut" || value === "table")
              onChange({ ...widget, type: value, measures: value === "donut" ? widget.measures.slice(0, 1) : widget.measures });
          }} />
      </Group>
      <Group grow align="start">
        <Select label="Group by" value={widget.dimension} allowDeselect={false}
          data={dashboardCatalog[widget.sourceKey].dimensions.map(value => ({ value, label: fieldLabel(value) }))} onChange={value => value && onChange({ ...widget, dimension: value })} />
        <MultiSelect label="Values" value={widget.measures}
          data={dashboardCatalog[widget.sourceKey].measures.map(value => ({ value, label: fieldLabel(value) }))} maxValues={widget.type === "donut" ? 1 : 8}
          onChange={values => { if (values.length) onChange({ ...widget, measures: values }); }} />
      </Group>
      {widget.type !== "table" && <TextInput label="Chart color" type="color" value={widget.appearance.color}
        onChange={e => onChange({ ...widget, appearance: { ...widget.appearance, color: e.currentTarget.value } })} />}
      <Group align="end">
        <NumberInput label="Row limit" placeholder="All rows" min={1} max={100} allowDecimal={false}
          value={widget.rowLimit ?? ""} onChange={value => onChange({ ...widget, rowLimit: typeof value === "number" ? value : undefined })} />
        <Switch label="Reverse order" checked={!!widget.reverse}
          onChange={event => onChange({ ...widget, reverse: event.currentTarget.checked })} />
      </Group>
      {widget.type !== "table" && <Switch label="Show chart legend" checked={widget.appearance.showLegend}
        onChange={event => onChange({ ...widget, appearance: { ...widget.appearance, showLegend: event.currentTarget.checked } })} />}
    </>}
    {"sourceKey" in widget && <SummaryFilterEditor widget={widget} onChange={updated => onChange(updated)} />}
  </>;
}

function SummaryFilterEditor({ widget, onChange }: {
  widget: Extract<DashboardWidget, { sourceKey: string }>;
  onChange: (value: Extract<DashboardWidget, { sourceKey: string }>) => void;
}) {
  const source = dashboardCatalog[widget.sourceKey];
  const filters = widget.filters ?? [];
  const fields = [...source.dimensions, ...source.measures];
  const setFilter = (index: number, filter: SummaryFilter) => onChange({
    ...widget, filters: filters.map((current, i) => i === index ? filter : current),
  });
  return <Stack gap="xs">
    <Text size="sm" fw={500}>Filter summary rows</Text>
    <Text size="xs" c="dimmed">Filters apply to grouped report rows after the month and tower filters. They do not filter individual bills or other records.</Text>
    {filters.map((filter, index) => {
      const numeric = (source.measures as readonly string[]).includes(filter.field);
      const operators = numeric
        ? [{ value: "eq", label: "Equals" }, { value: "neq", label: "Does not equal" }, { value: "gt", label: "Greater than" },
          { value: "gte", label: "At least" }, { value: "lt", label: "Less than" }, { value: "lte", label: "At most" }]
        : [{ value: "eq", label: "Equals" }, { value: "neq", label: "Does not equal" }, { value: "contains", label: "Contains" }];
      return <Group key={index} align="end" wrap="wrap">
        <Select label={"Field " + (index + 1)} value={filter.field} allowDeselect={false}
          data={fields.map(value => ({ value, label: fieldLabel(value) }))}
          onChange={field => {
            if (!field) return;
            setFilter(index, { field, operator: "eq", value: (source.measures as readonly string[]).includes(field) ? 0 : "" });
          }} />
        <Select label="Condition" value={filter.operator} allowDeselect={false} data={operators}
          onChange={operator => {
            if (operators.some(option => option.value === operator))
              setFilter(index, { ...filter, operator: operator as SummaryFilter["operator"] });
          }} />
        {numeric
          ? <NumberInput label="Value" value={typeof filter.value === "number" ? filter.value : 0}
              onChange={value => { if (typeof value === "number" && Number.isFinite(value)) setFilter(index, { ...filter, value }); }} />
          : <TextInput label="Value" maxLength={100} value={typeof filter.value === "string" ? filter.value : ""}
              onChange={event => setFilter(index, { ...filter, value: event.currentTarget.value })} />}
        <Button size="xs" variant="subtle" color="red" onClick={() => onChange({ ...widget, filters: filters.filter((_, i) => i !== index) })}>Remove filter</Button>
      </Group>;
    })}
    <Group><Button size="xs" variant="default" disabled={filters.length >= 8} onClick={() =>
      onChange({ ...widget, filters: [...filters, { field: source.dimensions[0], operator: "eq", value: "" }] })}>Add filter</Button></Group>
  </Stack>;
}

