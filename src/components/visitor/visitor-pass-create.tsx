"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Radio, Select, TextInput } from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconAlertCircle, IconBuilding, IconCalendar, IconCar, IconCircleCheck, IconIdBadge2, IconNumber1, IconPhone,
  IconRepeat, IconTools, IconUser, IconUserPlus, IconX,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { SectionCard } from "@/components/ui/section-card";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import {
  emptyVisitorPassDraft, restoreVisitorPassDraft, unchangedVisitorValidity, validCalendarDate,
  validVisitorDateTime, visitorPassCreateSchema, visitorValidityTime,
  type VisitorPassDraft,
} from "@/lib/admin-ui/visitor-pass-create";
import { api, ApiError } from "@/lib/client/api";
import type { Option, ResourceRow } from "@/lib/client/use-resource";
import { appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./visitor-pass-create.module.css";

type DraftErrors = Partial<Record<keyof VisitorPassDraft, string>>;

const words = {
  en: {
    title: "Create Visitor Pass", subtitle: "Register a visitor, assign a host unit, and issue a QR entry pass.",
    mobileSubtitle: "Register a visitor, assign a host unit, and issue a QR pass.",
    identity: "Visitor Identity", identityHelp: "Basic guest contact details and optional vehicle plate.", required: "Required *",
    name: "Visitor Name", namePlaceholder: "Enter visitor full name", phone: "Phone", phonePlaceholder: "09-XXX-XXX-XXX",
    phoneHelp: "Optional contact number", vehicle: "Vehicle No.", vehiclePlaceholder: "e.g. YGN-4A-2091",
    vehicleHelp: "Optional vehicle registration", visit: "Host & Visit Details", visitHelp: "Destination unit, visit purpose, and access pass type.",
    host: "Host Unit", hostPlaceholder: "Select Host Unit", loadingUnits: "Loading host units…", unitFailed: "Host units could not be loaded.",
    retry: "Try again", noUnits: "No matching host units", purpose: "Purpose", purposePlaceholder: "Guest visit, delivery, or service",
    guest: "Guest Visit", delivery: "Delivery", maintenance: "Maintenance", type: "Pass Type",
    single: "Single Entry", multi: "Multi Entry", contractor: "Contractor", shortSingle: "Single", shortMulti: "Multi",
    singleHelp: "Single-entry pass", multiHelp: "Multiple-entry pass", contractorHelp: "Contractor visit",
    validity: "Validity & Status", validityHelp: "Choose the start and end in Myanmar time (UTC+06:30).",
    gateValidityHelp: "Revoke this HikCentral pass and issue a new one to change its validity.",
    today: "Today", plusThree: "+3 Days", plusSeven: "+7 Days", from: "Start Date & Time", to: "End Date & Time",
    status: "Status", active: "Active", pending: "Pending Approval",
    pendingHelp: "This saves the pass as pending; approval requests are managed separately.", cancel: "Cancel", create: "Create Visitor",
    saved: "Visitor pass created.", failed: "The visitor pass could not be created.",
    storageFailed: "This browser could not save the draft. Your entries may be lost if you reload.",
    nameRequired: "Enter the visitor name.", nameTooLong: "Use 100 characters or fewer.",
    phoneInvalid: "Enter a valid phone number with 7–15 digits.", vehicleTooLong: "Use 40 characters or fewer.",
    hostRequired: "Select a host unit.", hostUnavailable: "This host unit is unavailable. Select another unit.",
    purposeTooLong: "Use 200 characters or fewer.", typeInvalid: "Select a pass type.",
    dateRequired: "Select a valid date and time.", dateOrder: "The end must be after the start.",
    datePast: "Valid To cannot be before today.", statusInvalid: "Select a valid status.",
  },
  mm: {
    title: "ဧည့်သည်ဝင်ခွင့် ဖန်တီးရန်", subtitle: "ဧည့်သည်မှတ်ပုံတင်ပြီး အိမ်ရှင်ယူနစ်နှင့် QR ဝင်ခွင့် သတ်မှတ်ပါ။",
    mobileSubtitle: "ဧည့်သည်မှတ်ပုံတင်ပြီး အိမ်ရှင်ယူနစ်နှင့် QR ဝင်ခွင့် သတ်မှတ်ပါ။",
    identity: "ဧည့်သည်အချက်အလက်", identityHelp: "ဧည့်သည်အမည်၊ ဆက်သွယ်ရန်နှင့် ယာဉ်နံပါတ်။", required: "လိုအပ်သည် *",
    name: "ဧည့်သည်အမည်", namePlaceholder: "ဧည့်သည်အမည်အပြည့်အစုံ ထည့်ပါ", phone: "ဖုန်း", phonePlaceholder: "09-XXX-XXX-XXX",
    phoneHelp: "မဖြစ်မနေ မလိုအပ်ပါ", vehicle: "ယာဉ်နံပါတ်", vehiclePlaceholder: "ဥပမာ YGN-4A-2091",
    vehicleHelp: "မဖြစ်မနေ မလိုအပ်ပါ", visit: "အိမ်ရှင်နှင့် လာရောက်မှု", visitHelp: "အိမ်ရှင်ယူနစ်၊ ရည်ရွယ်ချက်နှင့် ဝင်ခွင့်အမျိုးအစား။",
    host: "အိမ်ရှင်ယူနစ်", hostPlaceholder: "အိမ်ရှင်ယူနစ် ရွေးပါ", loadingUnits: "အိမ်ရှင်ယူနစ်များ ရယူနေသည်…", unitFailed: "အိမ်ရှင်ယူနစ်များ ရယူ၍မရပါ။",
    retry: "ထပ်စမ်းရန်", noUnits: "ကိုက်ညီသော ယူနစ် မတွေ့ပါ", purpose: "ရည်ရွယ်ချက်", purposePlaceholder: "ဧည့်သည်၊ ပို့ဆောင်မှု သို့မဟုတ် ဝန်ဆောင်မှု",
    guest: "ဧည့်လာရောက်ခြင်း", delivery: "ပို့ဆောင်မှု", maintenance: "ပြုပြင်ထိန်းသိမ်းမှု", type: "ဝင်ခွင့်အမျိုးအစား",
    single: "တစ်ကြိမ်ဝင်ခွင့်", multi: "အကြိမ်များစွာ", contractor: "ကန်ထရိုက်တာ", shortSingle: "တစ်ကြိမ်", shortMulti: "အကြိမ်များ",
    singleHelp: "တစ်ကြိမ်ဝင်ခွင့်", multiHelp: "အကြိမ်များစွာ ဝင်ခွင့်", contractorHelp: "ကန်ထရိုက်တာ လာရောက်မှု",
    validity: "သက်တမ်းနှင့် အခြေအနေ", validityHelp: "စတင်ချိန်နှင့် ကုန်ဆုံးချိန်ကို မြန်မာစံတော်ချိန် (UTC+06:30) ဖြင့် ရွေးပါ။",
    gateValidityHelp: "HikCentral ဝင်ခွင့်အချိန် ပြောင်းရန် ဤ pass ကို ရုပ်သိမ်းပြီး pass အသစ် ထုတ်ပါ။",
    today: "ယနေ့", plusThree: "+၃ ရက်", plusSeven: "+၇ ရက်", from: "စတင်ရက်နှင့် အချိန်", to: "ကုန်ဆုံးရက်နှင့် အချိန်",
    status: "အခြေအနေ", active: "အသုံးပြုဆဲ", pending: "အတည်ပြုရန် စောင့်ဆိုင်း",
    pendingHelp: "ဝင်ခွင့်ကို စောင့်ဆိုင်းဆဲအဖြစ် သိမ်းပါမည်။ အတည်ပြုတောင်းဆိုချက်များကို သီးခြားစီ စီမံရပါမည်။", cancel: "မလုပ်တော့ပါ", create: "ဧည့်သည်ဖန်တီးရန်",
    saved: "ဧည့်သည်ဝင်ခွင့် ဖန်တီးပြီးပါပြီ။", failed: "ဧည့်သည်ဝင်ခွင့် ဖန်တီး၍မရပါ။",
    storageFailed: "ဤ browser တွင် draft ကို မသိမ်းနိုင်ပါ။ Reload လုပ်လျှင် ဖြည့်ထားသည့်အချက်များ ပျောက်နိုင်ပါသည်။",
    nameRequired: "ဧည့်သည်အမည် ထည့်ပါ။", nameTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။",
    phoneInvalid: "ဂဏန်း ၇ လုံးမှ ၁၅ လုံးအတွင်း မှန်ကန်သော ဖုန်းနံပါတ် ထည့်ပါ။", vehicleTooLong: "စာလုံး ၄၀ ထက် မပိုစေရပါ။",
    hostRequired: "အိမ်ရှင်ယူနစ် ရွေးပါ။", hostUnavailable: "ဤယူနစ် မရှိတော့ပါ။ အခြားယူနစ် ရွေးပါ။",
    purposeTooLong: "စာလုံး ၂၀၀ ထက် မပိုစေရပါ။", typeInvalid: "ဝင်ခွင့်အမျိုးအစား ရွေးပါ။",
    dateRequired: "မှန်ကန်သော ရက်စွဲနှင့် အချိန်ကို ရွေးပါ။", dateOrder: "ကုန်ဆုံးချိန်သည် စတင်ချိန်ထက် နောက်ကျရပါမည်။",
    datePast: "ကုန်ဆုံးရက်သည် ယနေ့ထက် မစောရပါ။", statusInvalid: "မှန်ကန်သော အခြေအနေ ရွေးပါ။",
  },
} as const;

function pickerValue(value: string, end = false) {
  return validVisitorDateTime(value) ? toPickerDate(visitorValidityTime(value, end).toDate()) : null;
}

function dateValue(value: Date | null) {
  return value ? appDayjs(fromPickerDate(value)).format("YYYY-MM-DDTHH:mm") : "";
}

export function VisitorPassCreate({ userId, edit }: { userId: string; edit?: { id: string; initial: VisitorPassDraft; code?: string; gateManaged?: boolean } }) {
  const { lang } = useTranslation();
  const t = words[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const queryClient = useQueryClient();
  const storageKey = edit ? `sky-haven:visitor-pass-edit:v1:${userId}:${edit.id}` : "sky-haven:visitor-pass-create:v1:" + userId;
  const gateManaged = Boolean(edit?.gateManaged);
  const initialRef = useRef(edit?.initial);
  const baselineRef = useRef<VisitorPassDraft | null>(null);
  const extra = lang === "mm"
    ? { draftSaved: "မူကြမ်း သိမ်းထားသည်", cancelDraft: "မူကြမ်းရှင်းပြီး ထွက်ရန်", discardTitle: "မူကြမ်းကို ပယ်ဖျက်မလား။", discardSubtitle: "မထွက်မီ အတည်ပြုပါ။", discardMessage: "မသိမ်းရသေးသော အချက်အလက်များကို ပယ်ဖျက်မလား။", discardWarning: "မူကြမ်းကို ပယ်ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရပါ။", discard: "ပယ်ဖျက်ပြီး ထွက်ရန်", keep: "ဆက်ဖြည့်မည်", close: "ပိတ်ရန်", limit: "စာလုံးရေ ကန့်သတ်ချက် ပြည့်ပါပြီ", vehicleInvalid: "မှန်ကန်သော ယာဉ်နံပါတ် ထည့်ပါ။", datePast: "ရက်စွဲသည် ယနေ့ထက် မစောရပါ။" }
    : { draftSaved: "Draft saved", cancelDraft: "Clear draft & Cancel", discardTitle: "Discard draft?", discardSubtitle: "Confirm before leaving.", discardMessage: "Are you sure you want to discard your unsaved changes?", discardWarning: "Your draft will be removed and cannot be recovered.", discard: "Discard & Cancel", keep: "Keep Editing", close: "Close modal", limit: "Character limit reached", vehicleInvalid: "Enter a valid vehicle number.", datePast: "Date cannot be before today." };
  const editText = lang === "mm"
    ? { title: "ဧည့်သည်ဝင်ခွင့် ပြင်ဆင်ရန်", subtitle: "ဧည့်သည်နှင့် ဝင်ခွင့်အချက်အလက်များကို ပြင်ဆင်ပါ။", save: "ပြောင်းလဲမှု သိမ်းရန်", saved: "ဝင်ခွင့်အချက်အလက် သိမ်းပြီးပါပြီ။", expired: "သက်တမ်းကုန်", revoked: "ရုပ်သိမ်းပြီး" }
    : { title: "Edit Visitor Pass", subtitle: "Update the visitor and pass details.", save: "Save Changes", saved: "Visitor pass updated.", expired: "Expired", revoked: "Revoked" };
  const [draft, setDraft] = useState<VisitorPassDraft>(() => emptyVisitorPassDraft(""));
  const draftRef = useRef(draft);
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const submitting = useRef(false);
  const unitSearchEdited = useRef(false);
  const restoredMessage = lang === "mm" ? "မသိမ်းရသေးသော မူကြမ်းကို ပြန်ဖော်ထားပါသည်။ မသိမ်းမီ အချက်အလက်များကို စစ်ဆေးပါ။" : "An unsaved draft was restored. Review its details before saving.";
  const noChangesMessage = lang === "mm" ? "သိမ်းရန် ပြောင်းလဲမှု မရှိပါ။" : "There are no changes to save.";
  const units = useQuery({
    queryKey: ["units", "options"],
    queryFn: () => api<Option[]>("/api/resources/units?options=1"),
    staleTime: 60_000,
  });
  const create = useMutation({
    mutationFn: (values: VisitorPassDraft) => api<ResourceRow>(edit ? `/api/visitor-dashboard/registration/${encodeURIComponent(edit.id)}` : "/api/visitor-dashboard/registration/create", { method: edit ? "PATCH" : "POST", json: values }),
    onSuccess: () => { void queryClient.invalidateQueries(); },
  });

  useEffect(() => {
    const today = appDayjs().format("YYYY-MM-DD");
    let restored = initialRef.current ?? emptyVisitorPassDraft(today);
    baselineRef.current = restored;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        try {
          restored = restoreVisitorPassDraft(JSON.parse(raw), today, Boolean(initialRef.current));
          const original = initialRef.current;
          if (original) {
            for (const field of ["validFrom", "validTo"] as const) {
              if (gateManaged || unchangedVisitorValidity(restored[field], original[field])) restored[field] = original[field];
            }
          }
          setHasDraft(true);
          setRestoredDraft(true);
        } catch { /* Ignore an unreadable draft. */ }
      }
    } catch {
      setStorageFailed(true);
    }
    draftRef.current = restored;
    setDraft(restored);
    setReady(true);
  }, [gateManaged, storageKey]);

  const updateDraft = useCallback((patch: Partial<VisitorPassDraft>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    setErrors((current) => {
      const remaining = { ...current };
      for (const key of Object.keys(patch) as (keyof VisitorPassDraft)[]) delete remaining[key];
      if ("validFrom" in patch) delete remaining.validTo;
      return remaining;
    });
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
      setStorageFailed(false);
      setHasDraft(true);
    } catch {
      setStorageFailed(true);
    }
  }, [storageKey]);

  const displayError = (code: string | undefined) => {
    if (!code) return undefined;
    return (extra as Record<string, string>)[code] ?? (t as Record<string, string>)[code] ?? code;
  };
  const validateField = (field: keyof VisitorPassDraft) => {
    const result = visitorPassCreateSchema(undefined, Boolean(edit), initialRef.current).safeParse(draftRef.current);
    let message = result.success ? undefined : result.error.issues.find((issue) => issue.path[0] === field)?.message;
    if (field === "hostUnitId" && draftRef.current.hostUnitId && units.isSuccess && !units.data.some((unit) => unit.value === draftRef.current.hostUnitId)) message = "hostUnavailable";
    setErrors((current) => ({ ...current, [field]: message }));
  };
  const counter = (length: number, max: number) => <span>{length}/{max}{length >= max ? ` · ${extra.limit}` : ""}</span>;
  const hasChanges = Boolean(baselineRef.current && JSON.stringify(draft) !== JSON.stringify(baselineRef.current));
  const discard = () => {
    try { window.sessionStorage.removeItem(storageKey); } catch { setStorageFailed(true); setConfirmDiscard(false); return; }
    setConfirmDiscard(false);
    router.push(edit ? `/dashboard/visitors/registration/${encodeURIComponent(edit.id)}` : "/dashboard/visitors/registration");
  };
  const cancel = () => {
    if (hasDraft || hasChanges) setConfirmDiscard(true);
    else discard();
  };
  const today = appDayjs().format("YYYY-MM-DD");
  const fromDay = draft.validFrom.slice(0, 10);
  const toDay = draft.validTo.slice(0, 10);
  const firstSelectableEndDay = validCalendarDate(fromDay) && fromDay > today ? fromDay : today;
  const setDuration = (days: number) => {
    const endDay = appDayjs(firstSelectableEndDay).add(days, "day").format("YYYY-MM-DD");
    updateDraft({ validFrom: firstSelectableEndDay + draft.validFrom.slice(10), validTo: endDay + draft.validTo.slice(10) });
  };
  const unitOptions = units.data ?? [];
  const missingUnit = Boolean(draft.hostUnitId && units.isSuccess && !unitOptions.some((unit) => unit.value === draft.hostUnitId));
  const selectOptions = missingUnit ? [...unitOptions, { value: draft.hostUnitId, label: t.hostUnavailable, disabled: true }] : unitOptions;
  const inputClasses = { label: styles.inputLabel, input: styles.input, description: styles.description, error: styles.inputError, required: styles.required, section: styles.inputSection };
  const selectClasses = { ...inputClasses, dropdown: styles.dropdown, option: styles.option };
  const disabled = !ready || create.isPending || create.isSuccess;
  const preset = validCalendarDate(fromDay) && validCalendarDate(toDay)
    ? [0, 3, 7].find((days) => appDayjs(fromDay).add(days, "day").format("YYYY-MM-DD") === toDay)
    : undefined;
  const expired = edit && validVisitorDateTime(draft.validTo) && +visitorValidityTime(draft.validTo, true) <= Date.now();

  const submit = async () => {
    if (submitting.current || !ready || units.isPending || units.isError) return;
    if (edit && baselineRef.current && JSON.stringify(draftRef.current) === JSON.stringify(baselineRef.current)) {
      notifications.show({ color: "blue", message: noChangesMessage });
      return;
    }
    const result = visitorPassCreateSchema(undefined, Boolean(edit), initialRef.current).safeParse(draftRef.current);
    const nextErrors: DraftErrors = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof VisitorPassDraft | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
    }
    if (draft.hostUnitId && !unitOptions.some((unit) => unit.value === draft.hostUnitId)) nextErrors.hostUnitId = "hostUnavailable";
    if (!result.success || Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>("#create-visitor-pass [aria-invalid='true']")?.focus());
      return;
    }
    submitting.current = true;
    let succeeded = false;
    try {
      const saved = await create.mutateAsync(result.data);
      succeeded = true;
      try { window.sessionStorage.removeItem(storageKey); } catch { /* Saving succeeded even if storage is unavailable. */ }
      const message = edit ? editText.saved : t.saved;
      const syncMessage = edit && saved.doorQr?.status === "pending"
        ? lang === "mm" ? " HikCentral သို့ အချက်အလက် ပို့နေပါသည်။" : " Syncing changes to HikCentral."
        : "";
      notifications.show({ color: "green", message: `${message}${saved.code ? ` ${saved.code}` : ""}${syncMessage}` });
      router.push(edit ? `/dashboard/visitors/registration/${encodeURIComponent(edit.id)}` : "/dashboard/visitors/registration");
    } catch (reason) {
      if (reason instanceof ApiError && reason.fieldErrors) {
        const serverErrors: DraftErrors = {};
        for (const [field, messages] of Object.entries(reason.fieldErrors)) {
          if (field in draftRef.current && messages[0]) serverErrors[field as keyof VisitorPassDraft] = messages[0];
        }
        setErrors(serverErrors);
      }
      notifications.show({ color: "red", message: reason instanceof Error ? reason.message : t.failed });
    } finally {
      if (!succeeded) submitting.current = false;
    }
  };

  const passTypes = [
    { value: "Single Entry", label: t.single, short: t.shortSingle, description: t.singleHelp, icon: IconNumber1 },
    { value: "Multiple Entry", label: t.multi, short: t.shortMulti, description: t.multiHelp, icon: IconRepeat },
    { value: "Contractor", label: t.contractor, short: t.contractor, description: t.contractorHelp, icon: IconTools },
  ] as const;

  return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}>
    <div className={styles.workspace}>
      <section className={styles.heading}>
        <VisitorBreadcrumb items={[{ label: lang === "mm" ? "ဧည့်သည်" : "Visitor", href: "/dashboard/overview/visitors" }, { label: lang === "mm" ? "ဧည့်သည်များ" : "Visitors", href: "/dashboard/visitors/registration" }, { label: edit ? editText.title : lang === "mm" ? "ဝင်ခွင့်ဖန်တီးရန်" : "Create Pass" }]} />
        <div className={styles.titleLine}><h1>{edit ? editText.title : t.title}</h1>{edit?.code && <span className={styles.passCode}>{edit.code}</span>}</div>
        <p className={styles.desktopOnly}>{edit ? editText.subtitle : t.subtitle}</p><p className={styles.mobileOnly}>{edit ? editText.subtitle : t.mobileSubtitle}</p>
      </section>
      {storageFailed && <div className={styles.storageError} role="alert">{t.storageFailed}</div>}
      {restoredDraft && <Alert variant="light" color="yellow" icon={<IconAlertCircle size={18} />} role="status">{restoredMessage}</Alert>}
      <div className={styles.grid}>
        <form id="create-visitor-pass" className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <SectionCard headingId="identity-heading" title={t.identity} description={t.identityHelp} icon={<IconUser size={18} />}
            actions={<span className={styles.requiredNote}>{t.required}</span>} bodyClassName={styles.identityGrid}>
              <TextInput className={styles.fullWidth} label={t.name} placeholder={t.namePlaceholder} withAsterisk required maxLength={100}
                leftSection={<IconIdBadge2 size={18} />} value={draft.visitorName} onChange={(event) => updateDraft({ visitorName: event.currentTarget.value })}
                onBlur={() => validateField("visitorName")} description={counter(draft.visitorName.length, 100)}
                error={displayError(errors.visitorName)} disabled={disabled} classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} autoComplete="name" />
              <TextInput label={t.phone} placeholder={t.phonePlaceholder} description={t.phoneHelp} type="tel" maxLength={32}
                leftSection={<IconPhone size={18} />} value={draft.phone} onChange={(event) => updateDraft({ phone: event.currentTarget.value })}
                onBlur={() => validateField("phone")} error={displayError(errors.phone)} disabled={disabled} classNames={inputClasses} inputWrapperOrder={["label", "input", "description", "error"]} autoComplete="tel" />
              <TextInput label={t.vehicle} placeholder={t.vehiclePlaceholder} description={<>{t.vehicleHelp} · {counter(draft.vehicleNo.length, 40)}</>} maxLength={40}
                leftSection={<IconCar size={18} />} value={draft.vehicleNo} onChange={(event) => updateDraft({ vehicleNo: event.currentTarget.value })}
                onBlur={() => validateField("vehicleNo")} error={displayError(errors.vehicleNo)} disabled={disabled} classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
          </SectionCard>

          <SectionCard headingId="visit-heading" title={t.visit} description={t.visitHelp} icon={<IconBuilding size={18} />} bodyClassName={styles.visitGrid}>
              <div>
                <Select label={t.host} placeholder={units.isPending ? t.loadingUnits : t.hostPlaceholder} withAsterisk required searchable clearable
                  data={selectOptions} value={draft.hostUnitId || null} onChange={(value) => { unitSearchEdited.current = false; updateDraft({ hostUnitId: value ?? "" }); }}
                  onInput={(event) => { unitSearchEdited.current = true; if (!event.currentTarget.value && draftRef.current.hostUnitId) updateDraft({ hostUnitId: "" }); }}
                  onBlur={(event) => {
                    const selected = selectOptions.find((option) => option.value === draftRef.current.hostUnitId);
                    if (unitSearchEdited.current && selected && event.currentTarget.value !== selected.label) updateDraft({ hostUnitId: "" });
                    unitSearchEdited.current = false;
                    validateField("hostUnitId");
                  }} nothingFoundMessage={t.noUnits} error={displayError(errors.hostUnitId)} disabled={disabled || units.isPending || units.isError}
                  classNames={selectClasses} />
                {units.isError && <p className={styles.unitError} role="alert">{t.unitFailed} <Button type="button" variant="subtle" className={styles.retry} onClick={() => void units.refetch()}>{t.retry}</Button></p>}
              </div>
              <div>
                <TextInput label={t.purpose} placeholder={t.purposePlaceholder} maxLength={200} value={draft.purpose} description={counter(draft.purpose.length, 200)}
                  onChange={(event) => updateDraft({ purpose: event.currentTarget.value })} onBlur={() => validateField("purpose")} error={displayError(errors.purpose)} disabled={disabled} classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
                <div className={styles.purposeChips}>
                  {[{ label: t.guest, value: "Guest Visit" }, { label: t.delivery, value: "Delivery" }, { label: t.maintenance, value: "Maintenance" }].map((choice) =>
                    <Button key={choice.value} type="button" variant="default" className={styles.purposeChip} disabled={disabled}
                      onClick={() => updateDraft({ purpose: choice.value })}>{choice.label}</Button>
                  )}
                </div>
              </div>
              <Radio.Group className={styles.fullWidth} label={t.type} value={draft.type} onChange={(value) => updateDraft({ type: value as VisitorPassDraft["type"] })}
                error={displayError(errors.type)} classNames={{ label: styles.inputLabel, error: styles.inputError }}>
                <div className={styles.typeGrid}>{passTypes.map(({ value, label, short, description, icon: Icon }) =>
                  <Radio.Card key={value} value={value} className={styles.typeCard} disabled={disabled}>
                    <Icon size={20} className={styles.typeIcon} aria-hidden="true" />
                    <span><strong className={styles.desktopOnly}>{label}</strong><strong className={styles.mobileOnly}>{short}</strong><small>{description}</small></span>
                  </Radio.Card>
                )}{edit && draft.type && !passTypes.some((option) => option.value === draft.type) && <Radio.Card value={draft.type} className={styles.typeCard}><strong>{draft.type}</strong></Radio.Card>}</div>
              </Radio.Group>
          </SectionCard>

          <SectionCard headingId="validity-heading" title={t.validity} description={gateManaged ? t.gateValidityHelp : t.validityHelp} icon={<IconCalendar size={18} />} bodyClassName={styles.validityGrid}
            actions={<div className={styles.durationButtons}>{[{ days: 0, label: t.today }, { days: 3, label: t.plusThree }, { days: 7, label: t.plusSeven }].map(({ days, label }) =>
                <Button key={days} type="button" variant="default" className={styles.durationButton} aria-pressed={preset === days}
                  disabled={disabled || gateManaged} onClick={() => setDuration(days)}>{label}</Button>
              )}</div>}>
              <DateTimePicker label={t.from} placeholder="YYYY-MM-DD HH:mm" valueFormat="YYYY-MM-DD HH:mm" withAsterisk required
                value={pickerValue(draft.validFrom)} onChange={(value) => updateDraft({ validFrom: dateValue(value) })}
                minDate={toPickerDate(today)} onBlur={() => validateField("validFrom")}
                rightSection={<IconCalendar size={16} />} rightSectionPointerEvents="none"
                error={displayError(errors.validFrom)} disabled={disabled || gateManaged} classNames={inputClasses} />
              <DateTimePicker label={t.to} placeholder="YYYY-MM-DD HH:mm" valueFormat="YYYY-MM-DD HH:mm" withAsterisk required
                value={pickerValue(draft.validTo, true)} onChange={(value) => updateDraft({ validTo: dateValue(value) })}
                minDate={toPickerDate(firstSelectableEndDay)} onBlur={() => validateField("validTo")} rightSection={<IconCalendar size={16} />} rightSectionPointerEvents="none"
                error={displayError(errors.validTo)} disabled={disabled || gateManaged} classNames={inputClasses} />
              <Select label={t.status} data={[{ value: "Active", label: expired ? `${t.active} (${editText.expired})` : t.active }, { value: "Pending", label: t.pending }, ...(edit ? [{ value: "Expired", label: editText.expired }, { value: "Revoked", label: editText.revoked }] : []), ...(edit && draft.status && !["Active", "Pending", "Expired", "Revoked"].includes(draft.status) ? [{ value: draft.status, label: draft.status }] : [])]}
                value={draft.status} onChange={(value) => { if (value) updateDraft({ status: value as VisitorPassDraft["status"] }); }}
                description={draft.status === "Pending" ? t.pendingHelp : undefined} inputWrapperOrder={["label", "input", "description", "error"]}
                error={displayError(errors.status)} disabled={disabled} allowDeselect={false}
                classNames={{ ...selectClasses, description: styles.pendingHelp }} className={styles.statusField} />
          </SectionCard>
        </form>
      </div>
    </div>
    <div className={styles.actionBar}><div>
      {hasDraft && !storageFailed && <span className={styles.draftStatus} role="status"><IconCircleCheck size={16} aria-hidden="true" />{extra.draftSaved}</span>}
      <Button type="button" onClick={cancel} disabled={disabled} variant="default" className={styles.cancelButton} leftSection={<IconX size={18} />}>{hasDraft || hasChanges ? extra.cancelDraft : t.cancel}</Button>
      <Button data-action-resource="visitor-passes" data-page-action={edit ? "edit" : "create"} type="submit" form="create-visitor-pass" className={styles.createButton} leftSection={<IconUserPlus size={18} />}
        loading={create.isPending} disabled={!ready || units.isPending || units.isError || create.isSuccess}>{edit ? editText.save : t.create}</Button>
    </div></div>
    <ConfirmDeleteModal opened={confirmDiscard} onClose={() => setConfirmDiscard(false)} onConfirm={discard}
      title={extra.discardTitle} subtitle={extra.discardSubtitle} message={extra.discardMessage} warning={extra.discardWarning}
      confirmLabel={extra.discard} cancelLabel={extra.keep} closeLabel={extra.close} lang={lang === "mm" ? "my" : "en"} />
  </div>;
}
