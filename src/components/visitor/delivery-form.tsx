"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Select, TextInput } from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconAlertCircle, IconBox, IconBuilding, IconCalendar, IconCircleCheck, IconEdit, IconPhone, IconTruck, IconUser, IconX } from "@tabler/icons-react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { deliveryDraftFromRecord, deliveryFormSchema, deliveryGates, deliveryStatuses, emptyDeliveryDraft, restoreDeliveryDraft, type DeliveryDraft } from "@/lib/admin-ui/delivery-form";
import { api, ApiError } from "@/lib/client/api";
import { useResourceItem, type Option, type ResourceRow } from "@/lib/client/use-resource";
import { appISOString, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./visitor-pass-create.module.css";
import deliveryStyles from "./delivery-form.module.css";

type DraftErrors = Partial<Record<keyof DeliveryDraft, string>>;

const labels = {
  en: {
    visitor: "Visitor", directory: "Delivery Logs", createTitle: "Create Delivery", editTitle: "Edit Delivery",
    createSubtitle: "Record a delivery, assign a recipient unit, and set its status.",
    editSubtitle: "Update the delivery and recipient details.",
    details: "Delivery Information", detailsHelp: "Courier company, item, and arrival gate.", required: "Required *",
    company: "Delivery Company", companyPlaceholder: "Enter delivery company",
    item: "Item Type", itemPlaceholder: "Enter the item type", gate: "Gate", gatePlaceholder: "Select gate",
    courier: "Courier & Recipient", courierHelp: "Driver contact and destination unit details.",
    driver: "Driver Name", driverPlaceholder: "Enter driver name", phone: "Driver Phone", phonePlaceholder: "09-XXX-XXX-XXX",
    phoneHelp: "Optional contact number", unit: "Recipient Unit", unitPlaceholder: "Select Unit", loadingUnits: "Loading units…",
    unitFailed: "Units could not be loaded.", noUnits: "No matching units", retry: "Try again",
    recipient: "Recipient Name", recipientPlaceholder: "Defaults to the unit's resident", recipientHelp: "Optional recipient name",
    timings: "Timings & Status", timingsHelp: "Record the arrival, departure, and current delivery status.",
    arrival: "Arrival Time", departure: "Departure Time", timeHelp: "Myanmar Time (MMT)", status: "Status",
    arrived: "Arrived", delivered: "Delivered", returned: "Returned",
    create: "Create Delivery", save: "Save Changes", cancel: "Cancel", cancelDraft: "Clear draft & Cancel", draftSaved: "Draft saved",
    discardTitle: "Discard draft?", discardSubtitle: "Confirm before leaving.",
    discardMessage: "Are you sure you want to discard your unsaved changes?", discardWarning: "Your draft will be removed and cannot be recovered.",
    discard: "Discard & Cancel", keep: "Keep Editing", close: "Close modal", limit: "Character limit reached",
    storageFailed: "This browser could not save the draft. Your entries may be lost if you reload.",
    restored: "An unsaved draft was restored. Review its details before saving.", noChanges: "There are no changes to save.",
    created: "Delivery created.", updated: "Delivery updated.", failed: "The delivery could not be saved.",
    companyRequired: "Enter the delivery company.", companyTooLong: "Use 100 characters or fewer.",
    driverTooLong: "Use 100 characters or fewer.", phoneInvalid: "Enter a valid phone number with 7–15 digits.",
    unitRequired: "Select a recipient unit.", unitUnavailable: "This unit is unavailable. Select another unit.",
    recipientTooLong: "Use 100 characters or fewer.", itemRequired: "Enter the item type.", itemTooLong: "Use 200 characters or fewer.",
    gateRequired: "Select a gate.", arrivalRequired: "Select a valid arrival time.", departureInvalid: "Select a valid departure time.",
    departureOrder: "Departure must be on or after arrival.", statusInvalid: "Select a valid status.",
    loading: "Loading delivery…", notFound: "Delivery not found.", loadFailed: "The delivery could not be loaded.", back: "Back to Delivery Logs",
  },
  mm: {
    visitor: "ဧည့်သည်", directory: "ပို့ဆောင်မှုမှတ်တမ်းများ", createTitle: "ပို့ဆောင်မှု မှတ်တမ်းတင်ရန်", editTitle: "ပို့ဆောင်မှု ပြင်ဆင်ရန်",
    createSubtitle: "ပို့ဆောင်မှု၊ လက်ခံမည့်ယူနစ်နှင့် အခြေအနေကို မှတ်တမ်းတင်ပါ။",
    editSubtitle: "ပို့ဆောင်မှုနှင့် လက်ခံသူအချက်အလက်များကို ပြင်ဆင်ပါ။",
    details: "ပို့ဆောင်မှုအချက်အလက်", detailsHelp: "ပို့ဆောင်သည့်ကုမ္ပဏီ၊ ပစ္စည်းနှင့် ဝင်ပေါက်။", required: "လိုအပ်သည် *",
    company: "ပို့ဆောင်သည့်ကုမ္ပဏီ", companyPlaceholder: "ကုမ္ပဏီအမည် ထည့်ပါ",
    item: "ပစ္စည်းအမျိုးအစား", itemPlaceholder: "ပစ္စည်းအမျိုးအစား ထည့်ပါ", gate: "ဝင်ပေါက်", gatePlaceholder: "ဝင်ပေါက်ရွေးပါ",
    courier: "ပို့ဆောင်သူနှင့် လက်ခံသူ", courierHelp: "ပို့ဆောင်သူနှင့် လက်ခံမည့်ယူနစ် အချက်အလက်။",
    driver: "ပို့ဆောင်သူအမည်", driverPlaceholder: "ပို့ဆောင်သူအမည် ထည့်ပါ", phone: "ပို့ဆောင်သူဖုန်း", phonePlaceholder: "09-XXX-XXX-XXX",
    phoneHelp: "မဖြစ်မနေ မလိုအပ်ပါ", unit: "လက်ခံမည့်ယူနစ်", unitPlaceholder: "ယူနစ်ရွေးပါ", loadingUnits: "ယူနစ်များ ရယူနေသည်…",
    unitFailed: "ယူနစ်များ ရယူ၍မရပါ။", noUnits: "ကိုက်ညီသော ယူနစ် မတွေ့ပါ", retry: "ထပ်စမ်းရန်",
    recipient: "လက်ခံသူအမည်", recipientPlaceholder: "မထည့်ပါက ယူနစ်နေထိုင်သူကို ပြမည်", recipientHelp: "မဖြစ်မနေ မလိုအပ်ပါ",
    timings: "အချိန်နှင့် အခြေအနေ", timingsHelp: "ရောက်ရှိချိန်၊ ထွက်ခွာချိန်နှင့် လက်ရှိအခြေအနေ။",
    arrival: "ရောက်ရှိချိန်", departure: "ထွက်ခွာချိန်", timeHelp: "မြန်မာစံတော်ချိန် (MMT)", status: "အခြေအနေ",
    arrived: "ရောက်ရှိပြီး", delivered: "ပေးအပ်ပြီး", returned: "ပြန်ပို့ပြီး",
    create: "ပို့ဆောင်မှု ဖန်တီးရန်", save: "ပြောင်းလဲမှု သိမ်းရန်", cancel: "မလုပ်တော့ပါ", cancelDraft: "မူကြမ်းရှင်းပြီး ထွက်ရန်", draftSaved: "မူကြမ်း သိမ်းထားသည်",
    discardTitle: "မူကြမ်းကို ပယ်ဖျက်မလား။", discardSubtitle: "မထွက်မီ အတည်ပြုပါ။",
    discardMessage: "မသိမ်းရသေးသော အချက်အလက်များကို ပယ်ဖျက်မလား။", discardWarning: "မူကြမ်းကို ပယ်ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရပါ။",
    discard: "ပယ်ဖျက်ပြီး ထွက်ရန်", keep: "ဆက်ဖြည့်မည်", close: "ပိတ်ရန်", limit: "စာလုံးရေ ကန့်သတ်ချက် ပြည့်ပါပြီ",
    storageFailed: "ဤ browser တွင် မူကြမ်း မသိမ်းနိုင်ပါ။ Reload လုပ်လျှင် အချက်အလက်များ ပျောက်နိုင်ပါသည်။",
    restored: "မသိမ်းရသေးသော မူကြမ်းကို ပြန်ဖော်ထားပါသည်။ မသိမ်းမီ စစ်ဆေးပါ။", noChanges: "သိမ်းရန် ပြောင်းလဲမှု မရှိပါ။",
    created: "ပို့ဆောင်မှု မှတ်တမ်းတင်ပြီးပါပြီ။", updated: "ပို့ဆောင်မှု ပြင်ဆင်ပြီးပါပြီ။", failed: "ပို့ဆောင်မှုကို သိမ်း၍မရပါ။",
    companyRequired: "ကုမ္ပဏီအမည် ထည့်ပါ။", companyTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။",
    driverTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။", phoneInvalid: "ဂဏန်း ၇ လုံးမှ ၁၅ လုံးအတွင်း မှန်ကန်သော ဖုန်းနံပါတ် ထည့်ပါ။",
    unitRequired: "လက်ခံမည့်ယူနစ် ရွေးပါ။", unitUnavailable: "ဤယူနစ် မရှိတော့ပါ။ အခြားယူနစ် ရွေးပါ။",
    recipientTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။", itemRequired: "ပစ္စည်းအမျိုးအစား ထည့်ပါ။", itemTooLong: "စာလုံး ၂၀၀ ထက် မပိုစေရပါ။",
    gateRequired: "ဝင်ပေါက်ရွေးပါ။", arrivalRequired: "မှန်ကန်သော ရောက်ရှိချိန် ရွေးပါ။", departureInvalid: "မှန်ကန်သော ထွက်ခွာချိန် ရွေးပါ။",
    departureOrder: "ထွက်ခွာချိန်သည် ရောက်ရှိချိန်ထက် မစောရပါ။", statusInvalid: "မှန်ကန်သော အခြေအနေ ရွေးပါ။",
    loading: "ပို့ဆောင်မှု ရယူနေသည်…", notFound: "ပို့ဆောင်မှုမှတ်တမ်း မတွေ့ပါ။", loadFailed: "ပို့ဆောင်မှုမှတ်တမ်း ရယူ၍မရပါ။", back: "ပို့ဆောင်မှုစာရင်းသို့",
  },
} as const;

function pickerValue(value: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  try { return toPickerDate(value); } catch { return null; }
}

function timestampValue(value: Date | null) {
  return value && Number.isFinite(value.getTime()) ? appISOString(fromPickerDate(value)) : "";
}

export function DeliveryForm({ userId, edit }: { userId: string; edit?: { id: string; initial: DeliveryDraft; code?: string } }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const queryClient = useQueryClient();
  const storageKey = edit ? `sky-haven:delivery-edit:v1:${userId}:${edit.id}` : `sky-haven:delivery-create:v1:${userId}`;
  const initialRef = useRef(edit?.initial);
  const baselineRef = useRef<DeliveryDraft | null>(null);
  const [draft, setDraft] = useState(() => edit?.initial ?? emptyDeliveryDraft(new Date(0)));
  const draftRef = useRef(draft);
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const submitting = useRef(false);
  const unitSearchEdited = useRef(false);

  const units = useQuery({
    queryKey: ["units", "options"],
    queryFn: () => api<Option[]>("/api/resources/units?options=1"),
    staleTime: 60_000,
  });
  const save = useMutation({
    mutationFn: (values: DeliveryDraft) => api<ResourceRow>(
      edit ? `/api/resources/deliveries/${encodeURIComponent(edit.id)}` : "/api/resources/deliveries",
      { method: edit ? "PATCH" : "POST", json: values },
    ),
    onSuccess: () => { void queryClient.invalidateQueries(); },
  });

  useEffect(() => {
    const baseline = initialRef.current ?? emptyDeliveryDraft();
    baselineRef.current = baseline;
    let restored = baseline;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        try { restored = restoreDeliveryDraft(JSON.parse(raw), baseline); setHasDraft(true); setRestoredDraft(true); }
        catch { /* Ignore an unreadable stored draft. */ }
      }
    } catch { setStorageFailed(true); }
    draftRef.current = restored;
    setDraft(restored);
    setReady(true);
  }, [storageKey]);

  const updateDraft = useCallback((patch: Partial<DeliveryDraft>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    setErrors((current) => {
      const remaining = { ...current };
      for (const key of Object.keys(patch) as (keyof DeliveryDraft)[]) delete remaining[key];
      if ("arrival" in patch) delete remaining.departure;
      return remaining;
    });
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
      setStorageFailed(false);
      setHasDraft(true);
    } catch { setStorageFailed(true); }
  }, [storageKey]);

  const displayError = (code?: string) => code ? (t as Record<string, string>)[code] ?? code : undefined;
  const unitOptions = units.data ?? [];
  const missingUnit = Boolean(draft.unitId && units.isSuccess && !unitOptions.some((unit) => unit.value === draft.unitId));
  const selectOptions = missingUnit ? [...unitOptions, { value: draft.unitId, label: t.unitUnavailable, disabled: true }] : unitOptions;
  const validateField = (field: keyof DeliveryDraft) => {
    const result = deliveryFormSchema(initialRef.current).safeParse(draftRef.current);
    let message = result.success ? undefined : result.error.issues.find((issue) => issue.path[0] === field)?.message;
    if (field === "unitId" && draftRef.current.unitId && units.isSuccess && !units.data.some((unit) => unit.value === draftRef.current.unitId)) message = "unitUnavailable";
    setErrors((current) => ({ ...current, [field]: message }));
  };
  const counter = (length: number, maximum: number) => <span>{length}/{maximum}{length >= maximum ? ` · ${t.limit}` : ""}</span>;
  const hasChanges = Boolean(baselineRef.current && JSON.stringify(draft) !== JSON.stringify(baselineRef.current));
  const returnTo = edit ? `/dashboard/visitors/delivery/${encodeURIComponent(edit.id)}` : "/dashboard/visitors/delivery";
  const discard = () => {
    try { window.sessionStorage.removeItem(storageKey); } catch { setStorageFailed(true); setConfirmDiscard(false); return; }
    setConfirmDiscard(false);
    router.push(returnTo);
  };
  const inputClasses = { label: styles.inputLabel, input: styles.input, description: styles.description, error: styles.inputError, required: styles.required, section: styles.inputSection };
  const selectClasses = { ...inputClasses, dropdown: styles.dropdown, option: styles.option };
  const disabled = !ready || save.isPending || save.isSuccess;
  const statusOptions = [
    { value: "Arrived", label: t.arrived }, { value: "Delivered", label: t.delivered }, { value: "Returned", label: t.returned },
    ...(edit && draft.status && !deliveryStatuses.some((status) => status === draft.status) ? [{ value: draft.status, label: draft.status }] : []),
  ];
  const gateOptions: string[] = [...deliveryGates];
  if (edit && draft.gate && !gateOptions.includes(draft.gate)) gateOptions.push(draft.gate);

  const submit = async () => {
    if (submitting.current || !ready || units.isPending || units.isError) return;
    if (edit && baselineRef.current && JSON.stringify(draftRef.current) === JSON.stringify(baselineRef.current)) {
      notifications.show({ color: "blue", message: t.noChanges });
      return;
    }
    const result = deliveryFormSchema(initialRef.current).safeParse(draftRef.current);
    const nextErrors: DraftErrors = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof DeliveryDraft | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
    }
    if (draftRef.current.unitId && !unitOptions.some((unit) => unit.value === draftRef.current.unitId)) nextErrors.unitId = "unitUnavailable";
    if (!result.success || Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>("#delivery-form [aria-invalid='true']")?.focus());
      return;
    }
    submitting.current = true;
    let succeeded = false;
    try {
      const saved = await save.mutateAsync(result.data);
      succeeded = true;
      try { window.sessionStorage.removeItem(storageKey); } catch { /* The record was saved even if storage is unavailable. */ }
      notifications.show({ color: "green", message: `${edit ? t.updated : t.created}${saved.code ? " " + saved.code : ""}` });
      router.push(returnTo);
    } catch (reason) {
      if (reason instanceof ApiError && reason.fieldErrors) {
        const serverErrors: DraftErrors = {};
        for (const [field, messages] of Object.entries(reason.fieldErrors)) {
          if (field in draftRef.current && messages[0]) serverErrors[field as keyof DeliveryDraft] = messages[0];
        }
        setErrors(serverErrors);
      }
      notifications.show({ color: "red", message: reason instanceof Error ? reason.message : t.failed });
    } finally { if (!succeeded) submitting.current = false; }
  };

  return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}>
    <div className={styles.workspace}>
      <section className={styles.heading}>
        <VisitorBreadcrumb items={[{ label: t.visitor, href: "/dashboard/overview/visitors" }, { label: t.directory, href: "/dashboard/visitors/delivery" }, { label: edit ? t.editTitle : t.createTitle }]} />
        <div className={styles.titleLine}><h1>{edit ? t.editTitle : t.createTitle}</h1>{edit?.code && <span className={styles.passCode}>{edit.code}</span>}</div>
        <p>{edit ? t.editSubtitle : t.createSubtitle}</p>
      </section>
      {storageFailed && <div className={styles.storageError} role="alert">{t.storageFailed}</div>}
      {restoredDraft && <Alert variant="light" color="yellow" icon={<IconAlertCircle size={18} />} role="status">{t.restored}</Alert>}
      <div className={styles.grid}>
        <form id="delivery-form" className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <SectionCard headingId="delivery-info-heading" title={t.details} description={t.detailsHelp} icon={<IconTruck size={18} />}
            actions={<span className={styles.requiredNote}>{t.required}</span>} bodyClassName={styles.identityGrid}>
            <TextInput className={styles.fullWidth} label={t.company} placeholder={t.companyPlaceholder} withAsterisk required maxLength={100}
              leftSection={<IconBuilding size={18} />} value={draft.company} onChange={(event) => updateDraft({ company: event.currentTarget.value })}
              onBlur={() => validateField("company")} description={counter(draft.company.length, 100)} error={displayError(errors.company)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
            <TextInput label={t.item} placeholder={t.itemPlaceholder} withAsterisk required maxLength={200} leftSection={<IconBox size={18} />}
              value={draft.item} onChange={(event) => updateDraft({ item: event.currentTarget.value })} onBlur={() => validateField("item")}
              description={counter(draft.item.length, 200)} error={displayError(errors.item)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
            <Select label={t.gate} placeholder={t.gatePlaceholder} withAsterisk required data={gateOptions} value={draft.gate || null}
              onChange={(value) => updateDraft({ gate: value ?? "" })} onBlur={() => validateField("gate")} error={displayError(errors.gate)}
              disabled={disabled} allowDeselect={false} classNames={selectClasses} />
          </SectionCard>

          <SectionCard headingId="delivery-recipient-heading" title={t.courier} description={t.courierHelp} icon={<IconUser size={18} />} bodyClassName={styles.identityGrid}>
            <TextInput label={t.driver} placeholder={t.driverPlaceholder} maxLength={100} leftSection={<IconUser size={18} />}
              value={draft.driverName} onChange={(event) => updateDraft({ driverName: event.currentTarget.value })} onBlur={() => validateField("driverName")}
              description={counter(draft.driverName.length, 100)} error={displayError(errors.driverName)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
            <TextInput label={t.phone} placeholder={t.phonePlaceholder} description={t.phoneHelp} type="tel" maxLength={32} leftSection={<IconPhone size={18} />}
              value={draft.phone} onChange={(event) => updateDraft({ phone: event.currentTarget.value })} onBlur={() => validateField("phone")}
              error={displayError(errors.phone)} disabled={disabled} classNames={inputClasses} inputWrapperOrder={["label", "input", "description", "error"]} />
            <div>
              <Select label={t.unit} placeholder={units.isPending ? t.loadingUnits : t.unitPlaceholder} withAsterisk required searchable clearable
                data={selectOptions} value={draft.unitId || null} onChange={(value) => { unitSearchEdited.current = false; updateDraft({ unitId: value ?? "" }); }}
                onInput={(event) => { unitSearchEdited.current = true; if (!event.currentTarget.value && draftRef.current.unitId) updateDraft({ unitId: "" }); }}
                onBlur={(event) => {
                  const selected = selectOptions.find((option) => option.value === draftRef.current.unitId);
                  if (unitSearchEdited.current && selected && event.currentTarget.value !== selected.label) updateDraft({ unitId: "" });
                  unitSearchEdited.current = false;
                  validateField("unitId");
                }} nothingFoundMessage={t.noUnits} error={displayError(errors.unitId)} disabled={disabled || units.isPending || units.isError} classNames={selectClasses} />
              {units.isError && <p className={styles.unitError} role="alert">{t.unitFailed} <Button type="button" variant="subtle" className={styles.retry} onClick={() => void units.refetch()}>{t.retry}</Button></p>}
            </div>
            <TextInput label={t.recipient} placeholder={t.recipientPlaceholder} maxLength={100}
              value={draft.recipientName} onChange={(event) => updateDraft({ recipientName: event.currentTarget.value })} onBlur={() => validateField("recipientName")}
              description={<>{t.recipientHelp} · {counter(draft.recipientName.length, 100)}</>} error={displayError(errors.recipientName)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
          </SectionCard>

          <SectionCard headingId="delivery-timing-heading" title={t.timings} description={t.timingsHelp} icon={<IconCalendar size={18} />} bodyClassName={`${styles.validityGrid} ${deliveryStyles.timingGrid}`}>
            <DateTimePicker label={t.arrival} placeholder="YYYY-MM-DD hh:mm A" valueFormat="YYYY-MM-DD hh:mm A" withAsterisk required
              value={ready ? pickerValue(draft.arrival) : null} onChange={(value) => updateDraft({ arrival: timestampValue(value) })} onBlur={() => validateField("arrival")}
              rightSection={<IconCalendar size={16} />} rightSectionPointerEvents="none" description={t.timeHelp}
              error={displayError(errors.arrival)} disabled={disabled} classNames={inputClasses} />
            <DateTimePicker label={t.departure} placeholder="YYYY-MM-DD hh:mm A" valueFormat="YYYY-MM-DD hh:mm A" clearable
              value={ready ? pickerValue(draft.departure) : null} onChange={(value) => updateDraft({ departure: timestampValue(value) })} onBlur={() => validateField("departure")}
              description={t.timeHelp} error={displayError(errors.departure)} disabled={disabled} classNames={inputClasses} />
            <Select className={styles.statusField} label={t.status} withAsterisk required data={statusOptions} value={draft.status || null}
              onChange={(value) => updateDraft({ status: value ?? "" })} onBlur={() => validateField("status")} error={displayError(errors.status)}
              disabled={disabled} allowDeselect={false} classNames={selectClasses} />
          </SectionCard>
        </form>
      </div>
    </div>
    <div className={styles.actionBar}><div>
      {hasDraft && !storageFailed && <span className={styles.draftStatus} role="status"><IconCircleCheck size={16} aria-hidden="true" />{t.draftSaved}</span>}
      <Button type="button" onClick={() => hasDraft || hasChanges ? setConfirmDiscard(true) : discard()} disabled={disabled} variant="default" className={styles.cancelButton} leftSection={<IconX size={18} />}>{hasDraft || hasChanges ? t.cancelDraft : t.cancel}</Button>
      <Button data-page-action={edit ? "edit" : "create"} type="submit" form="delivery-form" className={styles.createButton} leftSection={edit ? <IconEdit size={18} /> : <IconTruck size={18} />}
        loading={save.isPending} disabled={!ready || units.isPending || units.isError || save.isSuccess}>{edit ? t.save : t.create}</Button>
    </div></div>
    <ConfirmDeleteModal opened={confirmDiscard} onClose={() => setConfirmDiscard(false)} onConfirm={discard}
      title={t.discardTitle} subtitle={t.discardSubtitle} message={t.discardMessage} warning={t.discardWarning}
      confirmLabel={t.discard} cancelLabel={t.keep} closeLabel={t.close} lang={lang === "mm" ? "my" : "en"} />
  </div>;
}

export function DeliveryEdit({ id, userId }: { id: string; userId: string }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const { data, isLoading, error, refetch } = useResourceItem("deliveries", id);
  if (isLoading || !data) return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}><div className={styles.workspace}>
    <section className={styles.heading}>
      <VisitorBreadcrumb items={[{ label: t.visitor, href: "/dashboard/overview/visitors" }, { label: t.directory, href: "/dashboard/visitors/delivery" }, { label: t.editTitle }]} />
      <h1>{t.editTitle}</h1>
      {isLoading ? <p role="status">{t.loading}</p> : <div role="alert">
        <p>{error instanceof ApiError && error.status === 404 ? t.notFound : t.loadFailed}</p>
        {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => void refetch()}>{t.retry}</Button>}
        <Button component={Link} href="/dashboard/visitors/delivery" variant="subtle">{t.back}</Button>
      </div>}
    </section>
  </div></div>;
  return <DeliveryForm key={id} userId={userId} edit={{ id, initial: deliveryDraftFromRecord(data._raw), code: data.code }} />;
}
