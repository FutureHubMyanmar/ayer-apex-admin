"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { IconCalendar, IconInfoCircle, IconRefresh } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { useTranslation } from "@/hooks/useTranslation";
import { detailText } from "@/lib/admin-ui/visitor-pass-detail";
import { selectedValidityPreset, validityPresetEnd } from "@/lib/admin-ui/visitor-pass-validity";
import { appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./reactivate-pass-modal.module.css";

export type ReactivatePassSummary = {
  id: string;
  code?: string | null;
  visitor?: string | null;
  type?: string | null;
  hostUnit?: string | null;
};

export type ReactivatePassValidity = { validFrom: string; validTo: string };

export type ReactivatePassModalProps = {
  opened: boolean;
  onClose: () => void;
  pass: ReactivatePassSummary | null;
  /** Save the chosen dates; reject to keep the modal open and show the error. */
  onReactivate: (validity: ReactivatePassValidity) => void | Promise<void>;
  loading?: boolean;
};

const labels = {
  en: {
    title: "Reactivate Pass", subtitle: "Extend validity to restore gate QR access.",
    close: "Close modal", presets: "Quick Validity Presets", todayOnly: "Today Only", threeDays: "3 Days", sevenDays: "7 Days",
    validFrom: "Valid From", validTo: "Valid To", cancel: "Cancel",
    dateHelp: (date: string) => "Select a validity period that includes today (" + date + ") to reactivate this pass.",
    dateError: "Select a valid date range that includes today.", saveError: "The pass could not be updated.",
  },
  mm: {
    title: "ပြန်လည်ဖွင့်ရန်", subtitle: "ဂိတ်ဝင်ခွင့် QR ပြန်လည်အသုံးပြုရန် သက်တမ်းတိုးပါ။",
    close: "ပိတ်ရန်", presets: "သက်တမ်းအမြန်ရွေးရန်", todayOnly: "ယနေ့သာ", threeDays: "၃ ရက်", sevenDays: "၇ ရက်",
    validFrom: "စတင်သည့်နေ့", validTo: "ကုန်ဆုံးသည့်နေ့", cancel: "မလုပ်တော့ပါ",
    dateHelp: (date: string) => "ယနေ့ (" + date + ") ပါဝင်သည့် သက်တမ်းကို ရွေးပြီး ဝင်ခွင့်ပြန်ဖွင့်ပါ။",
    dateError: "ယနေ့ပါဝင်သည့် မှန်ကန်သော သက်တမ်းကို ရွေးပါ။", saveError: "ဝင်ခွင့်အချက်အလက် ပြင်၍မရပါ။",
  },
};

/** A reusable validity form; the caller owns how the pass is saved. */
export function ReactivatePassModal({ opened, onClose, pass, onReactivate, loading = false }: ReactivatePassModalProps) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const [validFrom, setValidFrom] = useState<Date | null>(null);
  const [validTo, setValidTo] = useState<Date | null>(null);
  const [today, setToday] = useState("");
  const [dateError, setDateError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const currentForm = useRef({ active: false });

  useEffect(() => {
    const form = { active: opened };
    currentForm.current = form;
    setSubmitting(false);
    if (!opened) return;
    const currentDay = appDayjs().format("YYYY-MM-DD");
    const currentPickerDate = toPickerDate(currentDay);
    setToday(currentDay);
    setValidFrom(currentPickerDate);
    setValidTo(currentPickerDate);
    setDateError("");
    return () => { form.active = false; };
  }, [opened, pass?.id]);

  const code = detailText(pass?.code);
  const name = detailText(pass?.visitor);
  const type = detailText(pass?.type);
  const hostUnit = detailText(pass?.hostUnit);
  const selectedPreset = selectedValidityPreset(validFrom, validTo);
  const busy = loading || submitting;

  const selectPreset = (days: number) => {
    const start = validFrom ?? toPickerDate(appDayjs().format("YYYY-MM-DD"));
    setValidFrom(start);
    setValidTo(validityPresetEnd(start, days));
    setDateError("");
  };

  const submit = async () => {
    if (busy) return;
    const start = validFrom && appDayjs(fromPickerDate(validFrom)).format("YYYY-MM-DD");
    const end = validTo && appDayjs(fromPickerDate(validTo)).format("YYYY-MM-DD");
    const currentDay = appDayjs().format("YYYY-MM-DD");
    if (!start || !end || start > currentDay || end < currentDay || start > end) {
      setDateError(t.dateError);
      return;
    }
    const form = currentForm.current;
    setSubmitting(true);
    try {
      await onReactivate({ validFrom: start, validTo: end });
      if (form.active) onClose();
    } catch (reason) {
      if (form.active) setDateError(reason instanceof Error ? reason.message : t.saveError);
    } finally {
      if (form.active) setSubmitting(false);
    }
  };

  return <AdminModal opened={opened} onClose={onClose} title={t.title} subtitle={t.subtitle} closeLabel={t.close} lang={lang === "mm" ? "my" : "en"}>
    {(code || name || type || hostUnit) && <div className={styles.context}>
      {(code || name) && <div className={styles.contextIdentity}>{code && <span className={styles.contextCode}>{code}</span>}{name && <span className={styles.contextName}>{name}</span>}</div>}
      {(type || hostUnit) && <span className={styles.contextDetails}>{[type, hostUnit ? "Unit " + hostUnit : undefined].filter(Boolean).join(" · ")}</span>}
    </div>}
    <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div className={styles.form}>
        <div className={styles.presetGroup}>
          <span className={styles.presetLabel}>{t.presets}</span>
          <div className={styles.presetButtons}>
            {[{ days: 0, label: t.todayOnly }, { days: 2, label: t.threeDays }, { days: 6, label: t.sevenDays }].map(({ days, label }) =>
              <Button key={days} type="button" variant="default" aria-pressed={selectedPreset === days}
                className={styles.presetButton} onClick={() => selectPreset(days)}>{label}</Button>
            )}
          </div>
        </div>
        <div className={styles.dates}>
          <DateInput label={t.validFrom} value={validFrom} onChange={(value) => { setValidFrom(value); setDateError(""); }}
            valueFormat="YYYY-MM-DD" placeholder="YYYY-MM-DD" required rightSection={<IconCalendar size={16} />}
            rightSectionPointerEvents="none" classNames={{ label: styles.dateLabel, input: styles.dateInput, required: styles.required, error: styles.dateError }} />
          <DateInput label={t.validTo} value={validTo} onChange={(value) => { setValidTo(value); setDateError(""); }}
            valueFormat="YYYY-MM-DD" placeholder="YYYY-MM-DD" minDate={validFrom ?? undefined} error={dateError || undefined} required
            rightSection={<IconCalendar size={16} />} rightSectionPointerEvents="none"
            classNames={{ label: styles.dateLabel, input: styles.dateInput, required: styles.required, error: styles.dateError }} />
        </div>
        <div className={styles.notice}><IconInfoCircle size={16} aria-hidden="true" /><p>{t.dateHelp(today)}</p></div>
      </div>
      <AdminModalFooter className={styles.footer}>
        <Button type="button" variant="default" className={styles.cancel} onClick={onClose}>{t.cancel}</Button>
        <Button type="submit" className={styles.submit} leftSection={<IconRefresh size={18} />} loading={busy}>{t.title}</Button>
      </AdminModalFooter>
    </form>
  </AdminModal>;
}
