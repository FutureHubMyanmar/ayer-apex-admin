"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Select, Textarea, TextInput } from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconAlertCircle, IconBuilding, IconCalendar, IconCircleCheck, IconDoorEnter, IconEdit, IconIdBadge2, IconUser, IconUserPlus, IconX } from "@tabler/icons-react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { approvalStatusLabel } from "@/components/admin-ui/visitor-approval-status-badge";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { approvalDraftFromRecord, approvalFormSchema, approvalGates, emptyApprovalDraft, restoreApprovalDraft, type ApprovalDraft } from "@/lib/admin-ui/approval-form";
import { usePageActions } from "@/components/dashboard/page-action-scope";
import { decisionAction } from "@/lib/page-actions";
import { APPROVAL_PATH, APPROVAL_STATUSES, approvalReturnHref } from "@/lib/admin-ui/visitor-approval-nav";
import { api, ApiError } from "@/lib/client/api";
import { useResourceItem, type Option, type ResourceRow } from "@/lib/client/use-resource";
import { appISOString, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./visitor-pass-create.module.css";
import approvalStyles from "./approval-form.module.css";

type DraftErrors = Partial<Record<keyof ApprovalDraft, string>>;

const labels = {
  en: {
    visitorModule: "Visitor", directory: "Visitor Approvals", createTitle: "Create Approval Request", editTitle: "Edit Approval Request",
    createSubtitle: "Record a visitor request, assign a host unit, and set its status.", editSubtitle: "Update the request and host details.",
    identity: "Visitor Identity", identityHelp: "Basic information about the visitor.", required: "Required *",
    name: "Visitor Name", namePlaceholder: "Enter visitor full name",
    visit: "Host & Visit Details", visitHelp: "Destination unit, visit purpose, and entry gate.",
    unit: "Host Unit", unitPlaceholder: "Select Host Unit", loadingUnits: "Loading host units…", unitFailed: "Host units could not be loaded.",
    noUnits: "No matching host units", retry: "Try again", purpose: "Purpose", purposePlaceholder: "Guest visit, delivery, or service",
    guest: "Guest Visit", delivery: "Delivery", maintenance: "Maintenance", gate: "Entry Gate", gatePlaceholder: "Select Gate",
    officer: "Security Officer", officerPlaceholder: "Enter security officer", notes: "Notes", notesPlaceholder: "Add optional notes",
    timing: "Request & Status", timingHelp: "Set the request time and current approval status.", requestedAt: "Requested At", timeHelp: "Myanmar Time (MMT)", status: "Status",
    create: "Create Approval", save: "Save Changes", cancel: "Cancel", cancelDraft: "Clear draft & Cancel", draftSaved: "Draft saved",
    discardTitle: "Discard draft?", discardSubtitle: "Confirm before leaving.",
    discardMessage: "Are you sure you want to discard your unsaved changes?", discardWarning: "Your draft will be removed and cannot be recovered.",
    discard: "Discard & Cancel", keep: "Keep Editing", close: "Close modal", limit: "Character limit reached",
    storageFailed: "This browser could not save the draft. Your entries may be lost if you reload.",
    restored: "An unsaved draft was restored. Review its details before saving.", noChanges: "There are no changes to save.",
    created: "Approval request created.", updated: "Approval request updated.", failed: "The approval request could not be saved.",
    nameRequired: "Enter the visitor name.", nameTooLong: "Use 100 characters or fewer.",
    unitRequired: "Select a host unit.", unitUnavailable: "This host unit is unavailable. Select another unit.",
    gateRequired: "Select an entry gate.", purposeTooLong: "Use 200 characters or fewer.", requestedRequired: "Select a valid request time.",
    notesTooLong: "Use 2,000 characters or fewer.", officerTooLong: "Use 100 characters or fewer.", statusInvalid: "Select a valid status.",
    loading: "Loading approval request…", notFound: "Approval request not found.", loadFailed: "The request could not be loaded.", back: "Back to Approvals",
  },
  mm: {
    visitorModule: "ဧည့်သည်", directory: "ဧည့်သည်အတည်ပြုချက်များ", createTitle: "အတည်ပြုရန် တောင်းဆိုချက် ဖန်တီးရန်", editTitle: "တောင်းဆိုချက် ပြင်ဆင်ရန်",
    createSubtitle: "ဧည့်သည်တောင်းဆိုချက်၊ အိမ်ရှင်ယူနစ်နှင့် အခြေအနေကို မှတ်တမ်းတင်ပါ။", editSubtitle: "တောင်းဆိုချက်နှင့် အိမ်ရှင်အချက်အလက်ကို ပြင်ဆင်ပါ။",
    identity: "ဧည့်သည်အချက်အလက်", identityHelp: "ဧည့်သည်၏ အခြေခံအချက်အလက်။", required: "လိုအပ်သည် *",
    name: "ဧည့်သည်အမည်", namePlaceholder: "ဧည့်သည်အမည်အပြည့်အစုံ ထည့်ပါ",
    visit: "အိမ်ရှင်နှင့် လာရောက်မှု", visitHelp: "အိမ်ရှင်ယူနစ်၊ ရည်ရွယ်ချက်နှင့် ဝင်ပေါက်။",
    unit: "အိမ်ရှင်ယူနစ်", unitPlaceholder: "အိမ်ရှင်ယူနစ် ရွေးပါ", loadingUnits: "အိမ်ရှင်ယူနစ်များ ရယူနေသည်…", unitFailed: "အိမ်ရှင်ယူနစ်များ ရယူ၍မရပါ။",
    noUnits: "ကိုက်ညီသော ယူနစ် မတွေ့ပါ", retry: "ထပ်စမ်းရန်", purpose: "ရည်ရွယ်ချက်", purposePlaceholder: "ဧည့်သည်၊ ပို့ဆောင်မှု သို့မဟုတ် ဝန်ဆောင်မှု",
    guest: "ဧည့်လာရောက်ခြင်း", delivery: "ပို့ဆောင်မှု", maintenance: "ပြုပြင်ထိန်းသိမ်းမှု", gate: "ဝင်ပေါက်", gatePlaceholder: "ဝင်ပေါက်ရွေးပါ",
    officer: "လုံခြုံရေးတာဝန်ခံ", officerPlaceholder: "လုံခြုံရေးတာဝန်ခံ ထည့်ပါ", notes: "မှတ်ချက်", notesPlaceholder: "မှတ်ချက် ထည့်နိုင်ပါသည်",
    timing: "တောင်းဆိုချိန်နှင့် အခြေအနေ", timingHelp: "တောင်းဆိုချိန်နှင့် လက်ရှိအခြေအနေ သတ်မှတ်ပါ။", requestedAt: "တောင်းဆိုချိန်", timeHelp: "မြန်မာစံတော်ချိန် (MMT)", status: "အခြေအနေ",
    create: "တောင်းဆိုချက် ဖန်တီးရန်", save: "ပြောင်းလဲမှု သိမ်းရန်", cancel: "မလုပ်တော့ပါ", cancelDraft: "မူကြမ်းရှင်းပြီး ထွက်ရန်", draftSaved: "မူကြမ်း သိမ်းထားသည်",
    discardTitle: "မူကြမ်းကို ပယ်ဖျက်မလား။", discardSubtitle: "မထွက်မီ အတည်ပြုပါ။",
    discardMessage: "မသိမ်းရသေးသော အချက်အလက်များကို ပယ်ဖျက်မလား။", discardWarning: "မူကြမ်းကို ပယ်ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရပါ။",
    discard: "ပယ်ဖျက်ပြီး ထွက်ရန်", keep: "ဆက်ဖြည့်မည်", close: "ပိတ်ရန်", limit: "စာလုံးရေ ကန့်သတ်ချက် ပြည့်ပါပြီ",
    storageFailed: "ဤ browser တွင် မူကြမ်း မသိမ်းနိုင်ပါ။ Reload လုပ်လျှင် အချက်အလက်များ ပျောက်နိုင်ပါသည်။",
    restored: "မသိမ်းရသေးသော မူကြမ်းကို ပြန်ဖော်ထားပါသည်။ မသိမ်းမီ စစ်ဆေးပါ။", noChanges: "သိမ်းရန် ပြောင်းလဲမှု မရှိပါ။",
    created: "အတည်ပြုရန် တောင်းဆိုချက် ဖန်တီးပြီးပါပြီ။", updated: "တောင်းဆိုချက် ပြင်ဆင်ပြီးပါပြီ။", failed: "တောင်းဆိုချက်ကို သိမ်း၍မရပါ။",
    nameRequired: "ဧည့်သည်အမည် ထည့်ပါ။", nameTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။",
    unitRequired: "အိမ်ရှင်ယူနစ် ရွေးပါ။", unitUnavailable: "ဤယူနစ် မရှိတော့ပါ။ အခြားယူနစ် ရွေးပါ။",
    gateRequired: "ဝင်ပေါက်ရွေးပါ။", purposeTooLong: "စာလုံး ၂၀၀ ထက် မပိုစေရပါ။", requestedRequired: "မှန်ကန်သော တောင်းဆိုချိန် ရွေးပါ။",
    notesTooLong: "စာလုံး ၂,၀၀၀ ထက် မပိုစေရပါ။", officerTooLong: "စာလုံး ၁၀၀ ထက် မပိုစေရပါ။", statusInvalid: "မှန်ကန်သော အခြေအနေ ရွေးပါ။",
    loading: "တောင်းဆိုချက် ရယူနေသည်…", notFound: "တောင်းဆိုချက် မတွေ့ပါ။", loadFailed: "တောင်းဆိုချက် ရယူ၍မရပါ။", back: "အတည်ပြုချက်စာရင်းသို့",
  },
} as const;

function pickerValue(value: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  try { return toPickerDate(value); } catch { return null; }
}

function timestampValue(value: Date | null) {
  return value && Number.isFinite(value.getTime()) ? appISOString(fromPickerDate(value)) : "";
}

export function ApprovalForm({ userId, edit }: { userId: string; edit?: { id: string; initial: ApprovalDraft; code?: string } }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const queryClient = useQueryClient();
  const storageKey = edit ? `sky-haven:approval-edit:v1:${userId}:${edit.id}` : `sky-haven:approval-create:v1:${userId}`;
  const initialRef = useRef(edit?.initial);
  const baselineRef = useRef<ApprovalDraft | null>(null);
  const canAct = usePageActions("visitor-approvals");
  const [draft, setDraft] = useState(() => edit?.initial ?? emptyApprovalDraft(new Date(0)));
  const draftRef = useRef(draft);
  const [listHref, setListHref] = useState(APPROVAL_PATH);
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const submitting = useRef(false);
  const unitSearchEdited = useRef(false);
  const units = useQuery({ queryKey: ["units", "options"], queryFn: () => api<Option[]>("/api/resources/units?options=1"), staleTime: 60_000 });
  const save = useMutation({
    mutationFn: (values: ApprovalDraft) => api<ResourceRow>(edit ? `/api/resources/visitor-approvals/${encodeURIComponent(edit.id)}` : "/api/resources/visitor-approvals", { method: edit ? "PATCH" : "POST", json: values }),
    onSuccess: () => { void queryClient.invalidateQueries(); },
  });

  useEffect(() => {
    setListHref(approvalReturnHref());
    const baseline = initialRef.current ?? emptyApprovalDraft();
    baselineRef.current = baseline;
    let restored = baseline;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        try { restored = restoreApprovalDraft(JSON.parse(raw), baseline); setHasDraft(true); setRestoredDraft(true); }
        catch { /* Ignore an unreadable stored draft. */ }
      }
    } catch { setStorageFailed(true); }
    draftRef.current = restored;
    setDraft(restored);
    setReady(true);
  }, [storageKey]);

  const updateDraft = useCallback((patch: Partial<ApprovalDraft>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    setErrors((current) => {
      const remaining = { ...current };
      for (const key of Object.keys(patch) as (keyof ApprovalDraft)[]) delete remaining[key];
      return remaining;
    });
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
      setStorageFailed(false);
      setHasDraft(true);
    } catch { setStorageFailed(true); }
  }, [storageKey]);

  const unitOptions = units.data ?? [];
  const missingUnit = Boolean(draft.hostUnitId && units.isSuccess && !unitOptions.some((unit) => unit.value === draft.hostUnitId));
  const selectOptions = missingUnit ? [...unitOptions, { value: draft.hostUnitId, label: t.unitUnavailable, disabled: true }] : unitOptions;
  const displayError = (code?: string) => code ? (t as Record<string, string>)[code] ?? code : undefined;
  const validateField = (field: keyof ApprovalDraft) => {
    const result = approvalFormSchema(initialRef.current).safeParse(draftRef.current);
    let message = result.success ? undefined : result.error.issues.find((issue) => issue.path[0] === field)?.message;
    if (field === "hostUnitId" && draftRef.current.hostUnitId && units.isSuccess && !units.data.some((unit) => unit.value === draftRef.current.hostUnitId)) message = "unitUnavailable";
    setErrors((current) => ({ ...current, [field]: message }));
  };
  const counter = (length: number, maximum: number) => <span>{length}/{maximum}{length >= maximum ? ` · ${t.limit}` : ""}</span>;
  const hasChanges = Boolean(baselineRef.current && JSON.stringify(draft) !== JSON.stringify(baselineRef.current));
  const returnTo = edit ? `/dashboard/visitors/approval/${encodeURIComponent(edit.id)}` : listHref;
  const discard = () => {
    try { window.sessionStorage.removeItem(storageKey); } catch { setStorageFailed(true); setConfirmDiscard(false); return; }
    setConfirmDiscard(false);
    router.push(returnTo);
  };
  const inputClasses = { label: styles.inputLabel, input: styles.input, description: styles.description, error: styles.inputError, required: styles.required, section: styles.inputSection };
  const selectClasses = { ...inputClasses, dropdown: styles.dropdown, option: styles.option };
  const disabled = !ready || save.isPending || save.isSuccess;
  const statusOptions = APPROVAL_STATUSES.filter(status => {
    const decision = decisionAction("visitor-approvals", { status }, edit?.initial.status);
    return !decision || canAct(decision);
  }).map((status) => ({ value: status, label: approvalStatusLabel(status, lang) }));
  if (edit && draft.status && !APPROVAL_STATUSES.some((status) => status === draft.status)) statusOptions.push({ value: draft.status as (typeof APPROVAL_STATUSES)[number], label: draft.status });
  const gateOptions: string[] = [...approvalGates];
  if (edit && draft.gate && !gateOptions.includes(draft.gate)) gateOptions.push(draft.gate);

  const submit = async () => {
    if (submitting.current || !ready || units.isPending || units.isError) return;
    if (edit && baselineRef.current && JSON.stringify(draftRef.current) === JSON.stringify(baselineRef.current)) {
      notifications.show({ color: "blue", message: t.noChanges });
      return;
    }
    const result = approvalFormSchema(initialRef.current).safeParse(draftRef.current);
    const nextErrors: DraftErrors = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof ApprovalDraft | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
    }
    if (draftRef.current.hostUnitId && !unitOptions.some((unit) => unit.value === draftRef.current.hostUnitId)) nextErrors.hostUnitId = "unitUnavailable";
    if (!result.success || Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>("#approval-form [aria-invalid='true']")?.focus());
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
          if (field in draftRef.current && messages[0]) serverErrors[field as keyof ApprovalDraft] = messages[0];
        }
        setErrors(serverErrors);
      }
      notifications.show({ color: "red", message: reason instanceof Error ? reason.message : t.failed });
    } finally { if (!succeeded) submitting.current = false; }
  };

  return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}>
    <div className={styles.workspace}>
      <section className={styles.heading}>
        <VisitorBreadcrumb items={[{ label: t.visitorModule, href: "/dashboard/overview/visitors" }, { label: t.directory, href: listHref }, { label: edit ? t.editTitle : t.createTitle }]} />
        <div className={styles.titleLine}><h1>{edit ? t.editTitle : t.createTitle}</h1>{edit?.code && <span className={styles.passCode}>{edit.code}</span>}</div>
        <p>{edit ? t.editSubtitle : t.createSubtitle}</p>
      </section>
      {storageFailed && <div className={styles.storageError} role="alert">{t.storageFailed}</div>}
      {restoredDraft && <Alert variant="light" color="yellow" icon={<IconAlertCircle size={18} />} role="status">{t.restored}</Alert>}
      <div className={styles.grid}>
        <form id="approval-form" className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <SectionCard headingId="approval-identity-heading" title={t.identity} description={t.identityHelp} icon={<IconUser size={18} />}
            actions={<span className={styles.requiredNote}>{t.required}</span>} bodyClassName={styles.identityGrid}>
            <TextInput className={styles.fullWidth} label={t.name} placeholder={t.namePlaceholder} withAsterisk required maxLength={100}
              leftSection={<IconIdBadge2 size={18} />} value={draft.visitorName} onChange={(event) => updateDraft({ visitorName: event.currentTarget.value })}
              onBlur={() => validateField("visitorName")} description={counter(draft.visitorName.length, 100)} error={displayError(errors.visitorName)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} autoComplete="name" />
          </SectionCard>

          <SectionCard headingId="approval-visit-heading" title={t.visit} description={t.visitHelp} icon={<IconBuilding size={18} />} bodyClassName={styles.visitGrid}>
            <div>
              <Select label={t.unit} placeholder={units.isPending ? t.loadingUnits : t.unitPlaceholder} withAsterisk required searchable clearable
                data={selectOptions} value={draft.hostUnitId || null} onChange={(value) => { unitSearchEdited.current = false; updateDraft({ hostUnitId: value ?? "" }); }}
                onInput={(event) => { unitSearchEdited.current = true; if (!event.currentTarget.value && draftRef.current.hostUnitId) updateDraft({ hostUnitId: "" }); }}
                onBlur={(event) => {
                  const selected = selectOptions.find((option) => option.value === draftRef.current.hostUnitId);
                  if (unitSearchEdited.current && selected && event.currentTarget.value !== selected.label) updateDraft({ hostUnitId: "" });
                  unitSearchEdited.current = false;
                  validateField("hostUnitId");
                }} nothingFoundMessage={t.noUnits} error={displayError(errors.hostUnitId)} disabled={disabled || units.isPending || units.isError} classNames={selectClasses} />
              {units.isError && <p className={styles.unitError} role="alert">{t.unitFailed} <Button type="button" variant="subtle" className={styles.retry} onClick={() => void units.refetch()}>{t.retry}</Button></p>}
            </div>
            <div>
              <TextInput label={t.purpose} placeholder={t.purposePlaceholder} maxLength={200} value={draft.purpose} description={counter(draft.purpose.length, 200)}
                onChange={(event) => updateDraft({ purpose: event.currentTarget.value })} onBlur={() => validateField("purpose")} error={displayError(errors.purpose)} disabled={disabled}
                classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
              <div className={styles.purposeChips}>{[{ label: t.guest, value: "Guest Visit" }, { label: t.delivery, value: "Delivery" }, { label: t.maintenance, value: "Maintenance" }].map((choice) =>
                <Button key={choice.value} type="button" variant="default" className={styles.purposeChip} disabled={disabled} onClick={() => updateDraft({ purpose: choice.value })}>{choice.label}</Button>
              )}</div>
            </div>
            <Select label={t.gate} placeholder={t.gatePlaceholder} withAsterisk required data={gateOptions} value={draft.gate || null} leftSection={<IconDoorEnter size={18} />}
              onChange={(value) => updateDraft({ gate: value ?? "" })} onBlur={() => validateField("gate")} error={displayError(errors.gate)} disabled={disabled} allowDeselect={false} classNames={selectClasses} />
            <TextInput label={t.officer} placeholder={t.officerPlaceholder} maxLength={100} value={draft.securityOfficer} description={counter(draft.securityOfficer.length, 100)}
              onChange={(event) => updateDraft({ securityOfficer: event.currentTarget.value })} onBlur={() => validateField("securityOfficer")} error={displayError(errors.securityOfficer)} disabled={disabled}
              classNames={{ ...inputClasses, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
            <Textarea className={styles.fullWidth} label={t.notes} placeholder={t.notesPlaceholder} maxLength={2000} value={draft.notes} description={counter(draft.notes.length, 2000)}
              onChange={(event) => updateDraft({ notes: event.currentTarget.value })} onBlur={() => validateField("notes")} error={displayError(errors.notes)} disabled={disabled}
              classNames={{ ...inputClasses, input: `${styles.input} ${approvalStyles.notes}`, description: styles.counter }} inputWrapperOrder={["label", "input", "description", "error"]} />
          </SectionCard>

          <SectionCard headingId="approval-timing-heading" title={t.timing} description={t.timingHelp} icon={<IconCalendar size={18} />} bodyClassName={`${styles.validityGrid} ${approvalStyles.timingGrid}`}>
            <DateTimePicker label={t.requestedAt} placeholder="YYYY-MM-DD hh:mm A" valueFormat="YYYY-MM-DD hh:mm A" withAsterisk required
              value={ready ? pickerValue(draft.requestedAt) : null} onChange={(value) => updateDraft({ requestedAt: timestampValue(value) })} onBlur={() => validateField("requestedAt")}
              rightSection={<IconCalendar size={16} />} rightSectionPointerEvents="none" description={t.timeHelp} error={displayError(errors.requestedAt)} disabled={disabled} classNames={inputClasses} />
            <Select label={t.status} withAsterisk required data={statusOptions} value={draft.status || null}
              onChange={(value) => updateDraft({ status: value ?? "" })} onBlur={() => validateField("status")} error={displayError(errors.status)}
              disabled={disabled} allowDeselect={false} classNames={selectClasses} />
          </SectionCard>
        </form>
      </div>
    </div>
    <div className={styles.actionBar}><div>
      {hasDraft && !storageFailed && <span className={styles.draftStatus} role="status"><IconCircleCheck size={16} aria-hidden="true" />{t.draftSaved}</span>}
      <Button type="button" onClick={() => hasDraft || hasChanges ? setConfirmDiscard(true) : discard()} disabled={disabled} variant="default" className={styles.cancelButton} leftSection={<IconX size={18} />}>{hasDraft || hasChanges ? t.cancelDraft : t.cancel}</Button>
      <Button data-page-action={edit ? "edit" : "create"} type="submit" form="approval-form" className={styles.createButton} leftSection={edit ? <IconEdit size={18} /> : <IconUserPlus size={18} />}
        loading={save.isPending} disabled={!ready || units.isPending || units.isError || save.isSuccess}>{edit ? t.save : t.create}</Button>
    </div></div>
    <ConfirmDeleteModal opened={confirmDiscard} onClose={() => setConfirmDiscard(false)} onConfirm={discard}
      title={t.discardTitle} subtitle={t.discardSubtitle} message={t.discardMessage} warning={t.discardWarning}
      confirmLabel={t.discard} cancelLabel={t.keep} closeLabel={t.close} lang={lang === "mm" ? "my" : "en"} />
  </div>;
}

export function ApprovalEdit({ id, userId }: { id: string; userId: string }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const { data, isLoading, error, refetch } = useResourceItem("visitor-approvals", id);
  const [listHref, setListHref] = useState(APPROVAL_PATH);
  useEffect(() => { setListHref(approvalReturnHref()); }, []);
  if (isLoading || !data) return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}><div className={styles.workspace}>
    <section className={styles.heading}>
      <VisitorBreadcrumb items={[{ label: t.visitorModule, href: "/dashboard/overview/visitors" }, { label: t.directory, href: listHref }, { label: t.editTitle }]} />
      <h1>{t.editTitle}</h1>
      {isLoading ? <p role="status">{t.loading}</p> : <div role="alert">
        <p>{error instanceof ApiError && error.status === 404 ? t.notFound : t.loadFailed}</p>
        {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => void refetch()}>{t.retry}</Button>}
        <Button component={Link} href={listHref} variant="subtle">{t.back}</Button>
      </div>}
    </section>
  </div></div>;
  return <ApprovalForm key={id} userId={userId} edit={{ id, initial: approvalDraftFromRecord(data._raw), code: data.code }} />;
}
