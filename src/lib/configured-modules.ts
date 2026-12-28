import { dashboardLayouts } from "./module-layout";
import { z } from "zod";

const key = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,47}$/)
  .refine((value) => !Object.hasOwn(Object.prototype, value), "Choose a different key");
const label = z.string().trim().min(1).max(100);
export const moduleField = z.object({
  key,
  label,
  type: z.enum(["text", "number", "date", "select"]),
  required: z.boolean(),
  staffAssignee: z.boolean().optional(),
  options: z.array(label).max(80).default([]),
  readRoles: z.array(z.string().min(1)).max(200).default([]),
  writeRoles: z.array(z.string().min(1)).max(200).default([]),
});
const transition = z.object({
  key,
  label,
  from: label,
  to: label,
  updateField: key.optional(),
  updateValue: z.union([z.string().max(4000), z.number().finite()]).optional(),
  notifyCreator: z.boolean().optional(),
});
const grant = z.object({
  roleId: z.string().min(1),
  action: key,
  scope: z.enum(["own", "cross", "custom", "all"]),
  viewerDepartment: z.boolean().optional(),
  departments: z.array(label).max(100).default([]),
  conditions: z
    .array(z.object({ field: key, equals: z.union([z.string().max(2000), z.number().finite()]) }))
    .max(20)
    .default([]),
});
export const chartKinds = ["bar", "line", "area", "pie", "donut", "radar"] as const;
export const chartMeasures = ["count", "sum", "average", "minimum", "maximum"] as const;
const chart = z.object({
  title: label,
  kind: z.enum(chartKinds),
  group: z.union([key, z.literal("$state")]),
  measure: z.enum(chartMeasures),
  valueField: key.optional(),
  span: z.number().int().min(3).max(12).optional(),
  height: z.number().int().min(220).max(620).optional(),
});
export type ModuleChart = z.infer<typeof chart>;
export const defaultModuleChart: ModuleChart = {
  title: "Records by state",
  kind: "donut",
  group: "$state",
  measure: "count",
};
export function readableCharts(charts: ModuleChart[] | undefined, fields: { key: string }[]) {
  const visible = new Set(fields.map((f) => f.key));
  return (charts ?? [])
    .filter(
      (c) =>
        (c.group === "$state" || visible.has(c.group)) &&
        (c.measure === "count" || (c.valueField && visible.has(c.valueField))),
    )
    .map(c => {
      if (c.measure !== "count") return c;
      const clean = { ...c };
      delete clean.valueField;
      return clean;
    });
}
export const moduleDefinition = z
  .object({
    name: label,
    enabled: z.boolean(),
    parentId: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/).optional(),
    layout: z.enum(dashboardLayouts).optional(),
    charts:z.array(chart).max(24).optional(),
    fields: z.array(moduleField).min(1).max(60),
    ownerField: key.optional(),
    departmentField: key.optional(),
    initialState: label,
    workflows: z.array(transition).max(60),
    grants: z.array(grant).max(500),
  })
  .superRefine((module, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const fields = new Set(module.fields.map((field) => field.key));
    for (const chart of module.charts ?? []) {
      if (chart.group!=="$state" && !fields.has(chart.group)) fail("Choose a valid chart grouping field");
      if (chart.measure!=="count" && !module.fields.some(f=>f.key===chart.valueField && f.type==="number")) fail("Select a numeric chart value field");
    }
    for (const source of [module.ownerField, module.departmentField]) {
      if (source && !module.fields.some((f) => f.key === source && ["text", "select"].includes(f.type)))
        fail("Scope sources must reference a text or select field");
    }
    const actions = ["view", "create", "edit", "export", ...module.workflows.map((action) => action.key)];
    if (fields.size !== module.fields.length || new Set(actions).size !== actions.length)
      fail("Field and action keys must be unique");
    for (const field of module.fields) {
      if (
        field.type === "select" &&
        (!field.options.length || new Set(field.options).size !== field.options.length)
      )
        fail("Select fields need unique choices");
    }
    for (const step of module.workflows) {
      if (!step.updateField) continue;
      const field = module.fields.find((f) => f.key === step.updateField);
      if (!field || !valueSchema(field).safeParse(step.updateValue).success)
        fail("Workflow update must match its field type and choices");
    }
    for (const rule of module.grants) {
      if (
        rule.action === "create" &&
        module.fields.some(
          (f) =>
            f.required &&
            ((f.readRoles.length && !f.readRoles.includes(rule.roleId)) ||
              (f.writeRoles.length && !f.writeRoles.includes(rule.roleId))),
        )
      ) {
        fail("A creator must be able to fill all required fields");
      }
      if (rule.action !== "delete" && !actions.includes(rule.action)) fail("Unknown action: " + rule.action);
      if (rule.scope === "cross" && !rule.viewerDepartment && !rule.departments.length) fail("Cross view needs departments");
      if (
        rule.scope === "custom" &&
        (!rule.conditions.length || rule.conditions.some((c) => !fields.has(c.field)))
      )
        fail("Custom view needs valid field conditions");
    }
  });
export type ModuleDefinition = z.infer<typeof moduleDefinition>;
export type ModuleValues = Record<string, string | number>;
export type ModuleRow = { ownerId: string; department: string | null; state: string; values: ModuleValues };
export type ModuleActor = { id: string; roleId: string | null; department: string | null };

export function crossDepartments(grant: ModuleDefinition["grants"][number], actor: ModuleActor) {
  if (!grant.viewerDepartment) return grant.departments;
  return actor.department?.trim() ? [actor.department] : [];
}

export function allowedModuleAction(
  module: ModuleDefinition,
  actor: ModuleActor,
  action: string,
  row: ModuleRow,
) {
  return (
    module.enabled &&
    module.grants.some((rule) => {
      if (rule.roleId !== actor.roleId || rule.action !== action) return false;
      switch (rule.scope) {
        case "all":
          return true;
        case "own":
          return (module.ownerField ? row.values[module.ownerField] : row.ownerId) === actor.id;
        case "cross": {
          const department = module.departmentField ? row.values[module.departmentField] : row.department;
          return typeof department === "string" && crossDepartments(rule, actor).includes(department);
        }
        case "custom":
          return rule.conditions.length > 0 && rule.conditions.every((c) => row.values[c.field] === c.equals);
      }
    })
  );
}

function valueSchema(field: ModuleDefinition["fields"][number]) {
  let schema: z.ZodTypeAny = z.string().trim().min(1).max(4000);
  if (field.type === "number") schema = z.number().finite();
  if (field.type === "date") schema = z.string().date();
  if (field.type === "select") schema = z.enum(field.options as [string, ...string[]]);
  return schema;
}

export function parseModuleValues(module: ModuleDefinition, input: unknown): ModuleValues {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of module.fields) {
    const schema = valueSchema(field);
    shape[field.key] = field.required ? schema : schema.optional();
  }
  return z.object(shape).strict().parse(input) as ModuleValues;
}
