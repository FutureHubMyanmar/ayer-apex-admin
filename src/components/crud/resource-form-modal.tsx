"use client";

import { masterFieldSelectors } from "@/lib/master-field-context";
import { CustomColumnPicker } from "@/components/settings/custom-column-picker";

import { cancelButtonProps, createButtonProps, saveButtonProps } from "@/components/crud/form-action-props";

import { usePageActions } from "@/components/dashboard/page-action-scope";
import { decisionAction } from "@/lib/page-actions";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button, Grid, Group, Modal, MultiSelect, TagsInput, NumberInput, PasswordInput, Select, Stack, Switch, Text, Textarea, TextInput } from "@mantine/core";
import { RoleModulePermissions } from "./role-module-permissions";
import residentStyles from "./resident-form-modal.module.css";
import visitorStyles from "@/components/visitor/visitor-pass-create.module.css";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import { IconCalendar, IconCheck, IconPlus, IconX } from "@tabler/icons-react";
import { visitorStyledResources } from "./visitor-styled-resources";
import { DateInput, DateTimePicker, MonthPickerInput, TimeInput } from "@mantine/dates";
import { billingMonth } from "@/lib/billing-month";
import { isAmenityBookingResource } from "@/lib/amenity-calendar";
import { bookingStatusLabel } from "@/lib/amenity-booking-status";
import dayjs from "dayjs";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { forms, type Field } from "@/lib/client/fields";
import { useResourceItem, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/client/api";
import { billUnitError } from "@/lib/bill-unit";
import { FileUploadField, LineItemsEditor, RelationSelect, StaffAssignmentSelect, TechnicianMobileAccountSelect } from "./field-inputs";
import { invoiceLines, maintenance, visibleBills, type LineItem, type UnitBills } from "@/lib/client/invoice-items";
import { appISOString, fromPickerDate, toPickerDate } from "@/lib/date-time";
import { duplicateCharge } from "@/lib/invoice-charge";
import { useTranslation } from "@/hooks/useTranslation";

/** Pilot-only labelling for Visitor Approvals (design.md): other resources keep their existing labels. */
const PILOT_APPROVAL_LABELS_MM: Record<string, string> = {
  visitorName: "ဧည့်သည်အမည်",
  hostUnitId: "အိမ်ရှင် ယူနစ်",
  gate: "ဝင်ပေါက်",
  purpose: "လာရောက်ရည်ရွယ်ချက်",
  requestedAt: "တောင်းဆိုချိန်",
  notes: "မှတ်ချက်",
  securityOfficer: "လုံခြုံရေးတာဝန်ခံ",
  status: "အခြေအနေ",
};

type Column = import("@/lib/custom-columns").CustomColumn;
type TypeOption = { id: string; name: string; status: string; customFields: string[]; columns: Column[] };
type CustomValue = { field?: string; label: string; value: string };
const legacyRequest = "__previous_request_category__";

type Values = Record<string, any>;

const formBreakpoints = { xs: "24em", sm: "32em", md: "34em", lg: "50em", xl: "62em" };
const wideFormResources = new Set(["residents", "preventive-tasks", "invoices", "visitor-passes"]);

const isDateField = (f: Field) => f.type === "date" || f.type === "datetime";

function initialValues(resource: string, fields: Field[], row?: ResourceRow | null, overrides?: Values): Values {
  const raw = row?._raw ?? {};
  const isAmenityBooking = isAmenityBookingResource(resource);
  const values: Values = {};
  if (resource === "roles") values.actionChanges = {};
  for (const f of fields) {
    const v = row ? raw[f.name] : f.default;
    if (isAmenityBooking && f.name === "status" && typeof v === "string") {
      values[f.name] = bookingStatusLabel(v);
    } else if (f.type === "month") {
      const month = typeof v === "string" && billingMonth(v);
      values[f.name] = month ? new Date(month.key + "-01T00:00:00") : null;
    } else if (isDateField(f)) {
      const useToday = !row && f.required && v === undefined;
      values[f.name] = v ? toPickerDate(v) : useToday ? toPickerDate(new Date()) : null;
    }
    else if (f.type === "items")
      values[f.name] = (raw.items ?? []).map((i: any) => ({ sourceKey: i.sourceKey, description: i.description, quantity: i.quantity, unitPrice: i.unitPrice }));
    else if (f.type === "masterType") values[f.name] = v ?? (row && resource === "maintenance-requests" ? legacyRequest : null);
    else if (f.type === "customValues") values[f.name] = Array.isArray(v) ? v : [];
    else if (resource === "maintenance-requests" && f.name === "categories") values[f.name] = (v ?? []).filter((name: string) => name !== raw.category);
    else if (f.type === "password") values[f.name] = "";
    else if (f.type === "switch") values[f.name] = !!v;
    else if (f.type === "tags" || f.type === "taglist") values[f.name] = Array.isArray(v) ? v : [];
    else if (f.type === "number" || f.type === "money") values[f.name] = v ?? "";
    else values[f.name] = v ?? (f.type === "select" || f.type === "relation" || f.type === "file" ? null : "");
  }
  if (fields.some(f => f.type === "items")) values.excluded = [];
  if (Object.hasOwn(masterFieldSelectors, resource)) values.masterValues = raw.masterValues ?? [];
  return { ...values, ...overrides };
}

function toPayload(fields: Field[], values: Values, isEdit: boolean) {
  const out: Values = {};
  for (const f of fields) {
    let v = values[f.name];
    if (f.type === "month" && v instanceof Date) {
      v = dayjs(v).format("YYYY-MM");
    } else if (v instanceof Date) {
      const instant = fromPickerDate(v);
      v = f.type === "date" ? appISOString(instant).slice(0, 10) : appISOString(instant);
    }
    if (f.type === "password" && !v) {
      if (isEdit) continue;
    }
    out[f.name] = v === "" && f.type !== "text" && f.type !== "textarea" ? null : v;
  }
  return out;
}

export function ResourceFormModal({
  resource,
  opened,
  onClose,
  row,
  overrides,
  lockOverrides = false,
  titleContext,
  onSaved,
  mode = "modal",
}: {
  resource: string;
  opened: boolean;
  onClose: () => void;
  row?: ResourceRow | null;
  /** Values forced on create (e.g. pre-selected unit) */
  overrides?: Values;
  /** Keep fields supplied by the parent record fixed when creating a related record. */
  lockOverrides?: boolean;
  titleContext?: string;
  onSaved?: (row: ResourceRow) => void;
  mode?: "modal" | "page";
}) {
  const config = forms[resource] ?? { title: resource, fields: [] };
  const { create, update } = useResourceMutations(resource);
  const isEdit = !!row;
  const allowed = usePageActions(resource);
  const { lang } = useTranslation();
  const isPilotApproval = resource === "visitor-approvals";
  const pathname = usePathname();
  const visitorStyled = visitorStyledResources.has(resource) || (!isPilotApproval && !pathname.startsWith("/dashboard/visitors"));
  const displayLabel = (f: Field) =>
    isPilotApproval && lang === "mm" ? PILOT_APPROVAL_LABELS_MM[f.name] ?? f.label : f.label;

  const form = useForm<Values>({
    initialValues: initialValues(resource, config.fields, row, overrides),
    validate: Object.fromEntries(
      config.fields
        .filter((f) => f.required && f.type !== "password")
        .map((f) => [f.name, (v: unknown) => (v === null || v === undefined || v === "" ? (lang === "mm" && isPilotApproval ? `${displayLabel(f)} လိုအပ်ပါသည်` : `${f.label} is required`) : null)])
    ),
  });

  // Reset whenever the modal opens for a different record
  useEffect(() => {
    if (opened) {
      form.setValues(initialValues(resource, config.fields, row, overrides));
      form.resetDirty();
      form.clearErrors();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, row?.id]);

  const typeKind = resource === "maintenance-requests" ? "request" : resource === "payments" ? "payment" : null;
  const types = useQuery({
    queryKey: ["transaction-types", typeKind],
    enabled: opened && !!typeKind,
    queryFn: () => api<TypeOption[]>("/api/transaction-types/" + typeKind),
  });
  const typeKey = typeKind === "request" ? "requestTypeId" : "paymentTypeId";
  const selectedType = types.data?.find(type => type.id === form.values[typeKey]);
  const activeTypes = (types.data ?? []).filter(type => type.status === "Active");
  const customValues: CustomValue[] = form.values.customValues ?? [];
  const labels = [...new Set([...(selectedType?.customFields ?? []), ...customValues.map(field => field.label)])];

  const selector = masterFieldSelectors[resource];
  const selection = String(form.values[selector] ?? "");
  const masterColumns = useQuery({
    queryKey: ["master-record-fields", resource, selection],
    enabled: opened && selector !== undefined,
    queryFn: () => api<Column[]>("/api/master-record-fields/" + resource + "?selection=" + encodeURIComponent(selection)),
  });
  const previousValues: CustomValue[] = row?._raw.masterValues ?? [];
  const masterLabels = [...new Set([
    ...(masterColumns.data ?? []).map(column => column.name),
    ...(selection === String(row?._raw[selector] ?? "") ? previousValues.map(entry => entry.label) : []),
  ])];
  const waitingForFields = selector !== undefined && !masterColumns.data;
  const checkBillUnit = ["maintenance-fees", "utility-bills", "internet-bills", "entertainment-bills"].includes(resource);
  const unit = useResourceItem("units", (resource === "invoices" || checkBillUnit) && opened ? form.values.unitId : undefined);
  const unitError = checkBillUnit && form.values.unitId && unit.data
    ? billUnitError(unit.data.status, unit.data.hasActiveResident, lang === "mm")
    : null;
  const checkingUnit = checkBillUnit && !!form.values.unitId && unit.isLoading;

  const monthlyFee = unit.data?._raw.monthlyFee;
  const loadBills = resource === "invoices" && opened && !!form.values.unitId;
  const autoBills = loadBills && !isEdit;
  const issueMonth = loadBills && form.values.issueDate ? appISOString(fromPickerDate(form.values.issueDate)).slice(0, 7) : "";
  const bills = useQuery({
    queryKey: ["invoice-bills", form.values.unitId, issueMonth, row?.id],
    enabled: loadBills,
    queryFn: () => api<UnitBills>("/api/billing/invoice-bills?" + new URLSearchParams({
      unitId: form.values.unitId, month: issueMonth, invoiceId: row?.id ?? "",
    })),
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 1,
  });
  const snapshot = loadBills && !bills.isError && !bills.isFetching ? bills.data : undefined;
  const residentId = form.values.residentId || snapshot?.residents[0]?.id || null;
  const imported = visibleBills(autoBills ? snapshot : undefined, residentId, form.values.excluded);
  const shownItems = [...imported, ...(resource === "invoices" ? form.values.items ?? [] : [])];

  const submit = async (values: Values) => {
    if (waitingForFields) return;
    if (unitError) {
      form.setFieldError("unitId", unitError);
      notifications.show({ color: "red", title: lang === "mm" ? "သိမ်း၍ မရပါ" : "Could not save", message: unitError });
      return;
    }
    const payload = toPayload(config.fields, lockOverrides ? { ...values, ...overrides } : values, isEdit);
    if (selector !== undefined && (masterLabels.length || previousValues.length)) payload.masterValues = (values.masterValues ?? []).filter((entry: CustomValue) => masterLabels.includes(entry.label));
    if (typeKind === "request" && payload.requestTypeId === legacyRequest) {
      delete payload.requestTypeId;
      payload.category = row?._raw.category;
      payload.categories = [payload.category, ...payload.categories];
    }
    if (resource === "roles") payload.actionChanges = values.actionChanges;
    if (resource === "invoices") {
      if (loadBills && !snapshot) {
        form.setFieldError("items", "Wait for the unit’s bills to load or retry.");
        return;
      }
      if (autoBills) payload.residentId = residentId;
      const lines = invoiceLines(shownItems, monthlyFee);
      if (duplicateCharge(lines, snapshot?.blockedCharges)) {
        form.setFieldError("items", "Remove duplicate charges. Pay invoiced bills through their original invoice.");
        return;
      }
      if (!lines.length || lines.some(line => !line.description || line.unitPrice === "")) {
        form.setFieldError("items", "Each item needs a fee or description and a unit price.");
        return;
      }
      payload.items = lines;
    }
    if (!isEdit && resource === "visitor-passes") {
      if (payload.type === null) delete payload.type;
      if (payload.status === null) delete payload.status;
    }
    try {
      const saved = isEdit ? await update.mutateAsync({ id: row!.id, values: payload }) : await create.mutateAsync(payload);
      notifications.show({ color: "green", title: "Saved", message: `${config.title} ${saved.code ?? ""} saved.` });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        form.setErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, v.join(", ")])));
      }
      notifications.show({ color: "red", title: "Could not save", message: (err as Error).message });
    }
  };

  const renderField = (f: Field) => {
    const placeholder = f.placeholder ?? (
      f.type === "password" ? (isEdit ? "Keep current if blank" : "Enter password") : f.label
    );
    const props = { label: displayLabel(f), placeholder, withAsterisk: f.required, ...(visitorStyled ? { classNames: { label: visitorStyles.inputLabel, input: visitorStyles.input, required: visitorStyles.required, error: visitorStyles.inputError, description: visitorStyles.description, section: visitorStyles.inputSection, dropdown: visitorStyles.dropdown, option: visitorStyles.option } } : {}), ...form.getInputProps(f.name) };
    switch (f.type) {
      case "masterType": {
        const options = (types.data ?? []).filter(type => type.status === "Active" || type.id === row?._raw[typeKey])
          .map(type => ({ value: type.id, label: type.name }));
        if (typeKind === "request" && row && !row._raw.requestTypeId) options.push({ value: legacyRequest, label: row._raw.category });
        return <Select {...props} searchable clearable={!f.required} data={options}
          disabled={types.isLoading || types.isError || (typeKind === "request" && !!row?._raw.approvedAt)}
          error={types.isError ? "Could not load types. Reopen the form to retry." : props.error}
          nothingFoundMessage="No active types" onChange={value => {
            const primary = options.find(option => option.value === value)?.label;
            form.setValues({ [typeKey]: value, customValues: value === row?._raw[typeKey] ? row?._raw.customValues ?? [] : [],
              ...(typeKind === "request" && { categories: form.values.categories.filter((name: string) => name !== primary) }) });
          }} />;
      }
      case "customValues": {
        const master = f.name === "masterValues";
        const entries: CustomValue[] = master ? form.values.masterValues ?? [] : customValues;
        return (master ? masterLabels : labels).map(label => {
          const entry = entries.find(field => field.label === label);
          const column = (master ? masterColumns.data : selectedType?.columns)?.find(item => item.name === label);
          const update = (value: string) => form.setFieldValue(f.name, [
            ...entries.filter(item => item.label !== label), { label, value, ...(column && { field: column.field }) },
          ]);
          if (column?.type === "checkbox") return <Switch key={label} label={label} checked={entry?.value === "Yes"}
            onChange={event => update(event.currentTarget.checked ? "Yes" : "No")} />;
          return <TextInput key={label} label={label} maxLength={2000} step={column?.type === "number" ? "any" : undefined}
            type={column?.type ?? "text"} value={entry?.value ?? ""} onChange={event => update(event.currentTarget.value)} />;
        });
      }
      case "textarea":
        return <Textarea autosize minRows={3} {...props} />;
      case "password":
        return <PasswordInput {...props} label={isEdit ? f.label : f.label.replace(" (leave blank to keep)", "")} withAsterisk={!isEdit && (f.required || f.name === "password")} />;
      case "number":
        return <NumberInput {...props} />;
      case "money":
        return <NumberInput min={0} decimalScale={2} thousandSeparator="," {...props} />;
      case "date":
        return <DateInput valueFormat="YYYY-MM-DD" clearable={!f.required} {...props} />;
      case "month":
        return <MonthPickerInput {...props} valueFormat="MMMM YYYY" clearable={!f.required}
          rightSection={<IconCalendar size={17} aria-hidden />} rightSectionPointerEvents="none" />;
      case "datetime":
        return <DateTimePicker valueFormat="YYYY-MM-DD hh:mm A" clearable={!f.required} {...props} description="Myanmar Time (MMT)" />;
      case "time":
        return <TimeInput {...props} />;
      case "select": {
        const options = (f.options ?? []).filter(value => {
          const decision = f.name === "status" && decisionAction(resource, { status: value }, row?._raw.status);
          return !decision || allowed(decision);
        });
        const bookedRoom = resource === "meeting-bookings" && f.name === "room" ? row?._raw.room : null;
        const choices = bookedRoom && !options.includes(bookedRoom) ? [...options, bookedRoom] : options;
        return <Select data={choices} searchable clearable={!f.required} {...props} />;
      }
      case "relation":
        if (checkBillUnit && f.name === "unitId") {
          return <RelationSelect resource="units" {...props}
            description={checkingUnit ? (lang === "mm" ? "အခန်းကို စစ်ဆေးနေပါသည်…" : "Checking unit…") : undefined} />;
        }
        if (resource === "invoices" && !isEdit && f.name === "residentId") {
          return <Select {...props} searchable disabled={!snapshot?.residents.length} value={residentId}
            data={snapshot?.residents.map(r => ({ value: r.id, label: r.name })) ?? []}
            placeholder={!autoBills ? "Select a unit first" : bills.isError ? "Could not load residents"
              : !snapshot ? "Loading residents…" : "No active resident"}
            allowDeselect={false} />;
        }
        if ((resource === "maintenance-requests" || resource === "work-orders") && f.name === "staffId") {
          return <StaffAssignmentSelect {...props} placeholder={f.placeholder} />;
        }
        if (resource === "technicians" && f.name === "mobileStaffId") {
          return <TechnicianMobileAccountSelect {...props} />;
        }
        if (resource === "invoices" && f.name === "unitId") {
          return <RelationSelect resource="units" {...props} onChange={(unitId) => {
            if (unitId === form.values.unitId) return;
            form.setValues({ unitId, residentId: null, excluded: [], items: form.values.items.map((item: LineItem) =>
              item.description === maintenance && !item.custom ? { ...item, useMonthlyFee: true } : item) });
          }} />;
        }
        return <RelationSelect resource={f.resource!} {...props} />;
      case "tags":
        if (resource === "roles" && f.name === "permissions") {
          return <RoleModulePermissions value={form.values.permissions} role={form.values.name ?? ""} hidden={row?._raw.hiddenSidebar}
            changes={form.values.actionChanges} onActions={value => form.setFieldValue("actionChanges", value)}
            onChange={value => form.setFieldValue(f.name, value)} />;
        }
        if (typeKind === "request" && f.name === "categories") {
          const primary = selectedType?.name ?? row?._raw.category;
          const names = [...new Set([...activeTypes.map(type => type.name), ...(form.values.categories ?? [])])].filter(name => name !== primary);
          return <MultiSelect {...props} data={names} searchable clearable disabled={!!row?._raw.approvedAt} />;
        }
        return <MultiSelect data={f.options ?? []} searchable clearable {...props} />;
      case "taglist":
        if (f.name === "customFields") return <CustomColumnPicker value={form.values.customFields ?? []} onChange={labels => form.setFieldValue(f.name, labels)} />;
        return <TagsInput clearable {...props} />;
      case "switch":
        return <Switch mt="xl" label={f.label} description={f.description} {...form.getInputProps(f.name, { type: "checkbox" })} />;
      case "items":
        return <LineItemsEditor monthlyFee={monthlyFee} value={shownItems}
          notice={!loadBills ? "Select a unit to load outstanding bills."
            : bills.isError ? "Could not load bills." : bills.isFetching ? "Loading bills…" : isEdit ? undefined
            : imported.length ? `${imported.length} uninvoiced ${imported.length === 1 ? "bill" : "bills"} through ${snapshot?.month} included`
            : "No outstanding bills selected. Use Add item for extra charges."}
          blockedCharges={snapshot?.blockedCharges}
          retry={loadBills && bills.isError ? () => bills.refetch() : undefined}
          restore={form.values.excluded?.length ? () => form.setFieldValue("excluded", []) : undefined}
          onChange={(v) => {
            if (isEdit) return form.setFieldValue(f.name, v);
            const removed = imported.filter(item => !v.includes(item)).map(item => item.sourceKey);
            if (removed.length) form.setFieldValue("excluded", [...form.values.excluded, ...removed]);
            form.setFieldValue(f.name, v.filter(item => !item.sourceKey));
          }} error={form.errors[f.name]} />;
      case "file":
        return (
          <FileUploadField
            label={f.label}
            withAsterisk={f.required}
            value={form.values[f.name]}
            onChange={(id) => form.setFieldValue(f.name, id)}
            currentName={row?.fileName}
            error={form.errors[f.name]}
          />
        );
      default:
        return <TextInput type={f.type === "email" ? "email" : "text"} {...props} />;
    }
  };

  if (!config.fields.length) return null;
  if (!allowed(isEdit ? "edit" : "create")) return opened ? <p role="alert">Your role cannot perform this action.</p> : null;

  const formContent = <form data-create-modal={mode !== "page" && !isEdit || undefined} className={visitorStyled ? `${visitorStyles.form} ${residentStyles.visitorForm}` : undefined} onSubmit={form.onSubmit(submit, () => {
    if (unitError) form.setFieldError("unitId", unitError);
  })}>
        <Grid type="container" breakpoints={formBreakpoints}>
          {config.fields
            .filter((f) => (f.type !== "customValues" || labels.length > 0) && !(f.createOnly && isEdit) && !(lockOverrides && overrides && f.name in overrides))
            .map((f) => {
              const span = f.span ?? (f.type === "textarea" || f.type === "items" ? 12 : 6);
              return <Grid.Col key={f.name} span={{ base: 12, sm: Math.max(span, 6), md: span }}>{renderField(f)}</Grid.Col>;
            })}
          {masterLabels.length > 0 && <Grid.Col span={12}><Stack gap="sm">
            {resource === "payments" && <Text fw={600}>Payment method fields</Text>}
            {renderField({ name: "masterValues", label: "Custom fields", type: "customValues" })}
          </Stack></Grid.Col>}
          {masterColumns.isError && <Grid.Col span={12}><Button variant="subtle" onClick={() => masterColumns.refetch()}>Retry loading custom fields</Button></Grid.Col>}
        </Grid>
        {visitorStyled ? <div className={visitorStyles.actionBar}><div>
          <Button type="button" variant="default" className={visitorStyles.cancelButton} leftSection={<IconX size={18} aria-hidden="true" />} onClick={onClose}>Cancel</Button>
          <Button data-action-resource={resource} data-page-action={isEdit ? "edit" : "create"} type="submit" disabled={checkingUnit || waitingForFields} className={visitorStyles.createButton} leftSection={isEdit ? <IconCheck size={18} aria-hidden="true" /> : <IconPlus size={18} aria-hidden="true" />} loading={create.isPending || update.isPending}>{isEdit ? "Save Changes" : "Create"}</Button>
        </div></div> : <Group justify="flex-end" mt="xl">
          <Button {...cancelButtonProps} type="button" onClick={onClose}>{isPilotApproval && lang === "mm" ? "မလုပ်တော့ပါ" : "Cancel"}</Button>
          <Button data-action-resource={resource} data-page-action={isEdit ? "edit" : "create"} {...(isEdit ? saveButtonProps : createButtonProps)} type="submit" disabled={checkingUnit || waitingForFields} loading={create.isPending || update.isPending}>
            {isPilotApproval ? lang === "mm" ? isEdit ? "ပြောင်းလဲမှုများ သိမ်းရန်" : "တောင်းဆိုချက် ဖန်တီးရန်" : isEdit ? "Save changes" : "Create request" : isEdit ? "Save Changes" : "Create"}
          </Button>
        </Group>}
      </form>;
  if (mode === "page") return visitorStyled
    ? <SectionCard title={`${config.title} Information`}>{formContent}</SectionCard>
    : <div className={residentStyles.pageForm}>{formContent}</div>;

  if (visitorStyled) return <AdminModal opened={opened} onClose={onClose}
    title={[`${isEdit ? "Edit" : "Add"} ${config.title}`, row?.code, titleContext].filter(Boolean).join(" · ")}
    size={wideFormResources.has(resource) ? "xl" : "lg"} lang={lang === "mm" ? "my" : "en"}>
    <div className={residentStyles.visitorModalForm}>{formContent}</div>
  </AdminModal>;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        isPilotApproval
          ? [
              lang === "mm" ? (isEdit ? "တောင်းဆိုချက် ပြင်ဆင်ရန်" : "တောင်းဆိုချက်အသစ်") : isEdit ? "Edit request" : "New request",
              row?.code,
              titleContext,
            ]
              .filter(Boolean)
              .join(" · ")
          : [`${isEdit ? "Edit" : "Add"} ${config.title}`, row?.code, titleContext].filter(Boolean).join(" · ")
      }
      size={wideFormResources.has(resource) ? "xl" : "lg"}
      radius="md"
      classNames={{ content: residentStyles.content, header: residentStyles.header, title: residentStyles.title, close: residentStyles.close, body: residentStyles.body }}
    >
      {formContent}
    </Modal>
  );
}
