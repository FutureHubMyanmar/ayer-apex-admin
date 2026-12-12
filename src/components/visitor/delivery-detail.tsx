"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ActionIcon, Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBuilding, IconCalendar, IconCircleCheck, IconCopy, IconEdit, IconHistory, IconPhone, IconRefresh, IconTruck, IconX } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { deliveryTimeline, type DeliveryEvent } from "@/lib/admin-ui/delivery-detail";
import { hostUnitDetailHref } from "@/lib/admin-ui/visitor-registration-columns";
import { detailText } from "@/lib/admin-ui/visitor-pass-detail";
import { ApiError } from "@/lib/client/api";
import { useResourceItem, useResourceMutations } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
import deliveryStyles from "./delivery-detail.module.css";

const labels = {
  en: {
    visitor: "Visitor", directory: "Delivery Logs", delivery: "Delivery", title: "Delivery Detail", logged: "Logged",
    create: "Create Delivery", edit: "Edit Details", markDelivered: "Mark Delivered", markArrived: "Mark Arrived Again",
    summary: "Delivery Summary", copyId: "Copy ID", markReturned: "Mark Returned",
    information: "Delivery Information", company: "Delivery Company", item: "Item Type", driver: "Driver Name", phone: "Driver Contact",
    recipient: "Recipient & Timings", unit: "Recipient Unit", recipientName: "Recipient Name", gate: "Gate",
    arrival: "Arrival Time", departure: "Departure Time", timeline: "Delivery & Activity Timeline", mobileTimeline: "Activity Timeline",
    createdEvent: "Delivery Logged", arrivalEvent: "Arrival Recorded", departureEvent: "Departure Recorded",
    copied: "Copied to clipboard.", copyFailed: "Could not copy to clipboard.", copy: "Copy", copyPhone: "Copy phone number", call: "Call",
    updated: "Delivery status updated.", updateFailed: "The delivery status could not be updated.", unexpectedStatus: "The delivery was updated, but its status was not changed.",
    loading: "Loading delivery details…", notFound: "Delivery not found.", loadFailed: "The delivery could not be loaded.", retry: "Try again", back: "Back to Delivery Logs",
    confirmTitle: "Mark as returned?", confirmSubtitle: "Confirm the delivery before updating its status.",
    confirmMessage: "Mark this delivery as returned to the courier?", cancel: "Cancel", close: "Close modal", dismiss: "Dismiss",
    statuses: { Arrived: "Arrived", Delivered: "Delivered", Returned: "Returned", Pending: "Pending" },
  },
  mm: {
    visitor: "ဧည့်သည်", directory: "ပို့ဆောင်မှုမှတ်တမ်းများ", delivery: "ပို့ဆောင်မှု", title: "ပို့ဆောင်မှု အသေးစိတ်", logged: "မှတ်တမ်းတင်ချိန်",
    create: "ပို့ဆောင်မှုအသစ်", edit: "အသေးစိတ်ပြင်ရန်", markDelivered: "ပေးအပ်ပြီး သတ်မှတ်ရန်", markArrived: "ရောက်ရှိပြီး ပြန်သတ်မှတ်ရန်",
    summary: "ပို့ဆောင်မှုအကျဉ်း", copyId: "ID ကူးရန်", markReturned: "ပြန်ပို့ပြီး သတ်မှတ်ရန်",
    information: "ပို့ဆောင်မှုအချက်အလက်", company: "ပို့ဆောင်သည့်ကုမ္ပဏီ", item: "ပစ္စည်းအမျိုးအစား", driver: "ပို့ဆောင်သူအမည်", phone: "ပို့ဆောင်သူဖုန်း",
    recipient: "လက်ခံသူနှင့် အချိန်များ", unit: "လက်ခံမည့်ယူနစ်", recipientName: "လက်ခံသူအမည်", gate: "ဝင်ပေါက်",
    arrival: "ရောက်ရှိချိန်", departure: "ထွက်ခွာချိန်", timeline: "ပို့ဆောင်မှု လုပ်ဆောင်ချက်မှတ်တမ်း", mobileTimeline: "လုပ်ဆောင်ချက်မှတ်တမ်း",
    createdEvent: "ပို့ဆောင်မှု မှတ်တမ်းတင်ပြီး", arrivalEvent: "ရောက်ရှိချိန် မှတ်တမ်းတင်ပြီး", departureEvent: "ထွက်ခွာချိန် မှတ်တမ်းတင်ပြီး",
    copied: "ကူးယူပြီးပါပြီ။", copyFailed: "ကူးယူ၍မရပါ။", copy: "ကူးရန်", copyPhone: "ဖုန်းနံပါတ်ကူးရန်", call: "ဖုန်းခေါ်ရန်",
    updated: "ပို့ဆောင်မှုအခြေအနေ ပြင်ဆင်ပြီးပါပြီ။", updateFailed: "ပို့ဆောင်မှုအခြေအနေ ပြင်ဆင်၍မရပါ။", unexpectedStatus: "ပြင်ဆင်ပြီးသော်လည်း အခြေအနေ မပြောင်းလဲပါ။",
    loading: "ပို့ဆောင်မှုအချက်အလက် ရယူနေသည်…", notFound: "ပို့ဆောင်မှုမှတ်တမ်း မတွေ့ပါ။", loadFailed: "ပို့ဆောင်မှုမှတ်တမ်း ရယူ၍မရပါ။", retry: "ထပ်စမ်းရန်", back: "ပို့ဆောင်မှုစာရင်းသို့",
    confirmTitle: "ပြန်ပို့ပြီး သတ်မှတ်မလား။", confirmSubtitle: "အခြေအနေမပြောင်းမီ အတည်ပြုပါ။",
    confirmMessage: "ဤပစ္စည်းကို ပို့ဆောင်သူထံ ပြန်ပို့ပြီးဟု သတ်မှတ်မလား။", cancel: "မလုပ်တော့ပါ", close: "ပိတ်ရန်", dismiss: "ပိတ်ရန်",
    statuses: { Arrived: "ရောက်ရှိပြီး", Delivered: "ပေးအပ်ပြီး", Returned: "ပြန်ပို့ပြီး", Pending: "စောင့်ဆိုင်းဆဲ" },
  },
} as const;

function Status({ status, lang, dot = false }: { status: string; lang: "en" | "mm"; dot?: boolean }) {
  const tone = status === "Arrived" ? deliveryStyles.info : status === "Delivered" ? styles.success : status === "Pending" ? styles.warning : styles.neutral;
  const label = (labels[lang].statuses as Record<string, string>)[status] ?? status;
  return <span className={`${styles.status} ${tone}`}>{dot && <span className={styles.statusDot} aria-hidden="true" />}{label}</span>;
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <div className={styles.field}><dt>{label}</dt><dd>{children}</dd></div>;
}

function formatTimestamp(value: string) {
  try {
    const date = appDayjs(value);
    return date.isValid() ? date.format("YYYY-MM-DD · hh:mm A") + " MMT" : value;
  } catch { return value; }
}

export function DeliveryDetail({ id }: { id: string }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const { data: item, isLoading, error, refetch } = useResourceItem("deliveries", id);
  const { update } = useResourceMutations("deliveries");
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [returnError, setReturnError] = useState("");
  const updating = useRef(false);
  const focusAfterReturn = useRef(false);
  const pageRef = useRef<HTMLDivElement>(null);

  if (isLoading) return <div className={styles.page}><p className={styles.message} role="status">{t.loading}</p></div>;
  if (!item) return <div className={styles.page}><div className={styles.empty} role="alert">
    <p>{error instanceof ApiError && error.status === 404 ? t.notFound : t.loadFailed}</p>
    {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => void refetch()}>{t.retry}</Button>}
    <Button component={Link} href="/dashboard/visitors/delivery" variant="subtle" color="red">{t.back}</Button>
  </div></div>;

  const code = detailText(item.code);
  const company = detailText(item.company);
  const itemType = detailText(item.item);
  const driver = detailText(item.driverName);
  const phone = detailText(item.phone);
  const unit = detailText(item.unit);
  const recipient = detailText(item.recipientName);
  const gate = detailText(item.gate);
  const arrival = detailText(item.arrival);
  const departure = detailText(item.departure);
  const status = detailText(item.status);
  const loggedAt = detailText(item._raw?.createdAt);
  const unitHref = hostUnitDetailHref(unit, item._raw?.unitId);
  const phoneLink = phone?.replace(/[^\d+]/g, "");
  const timeline = deliveryTimeline(item);
  const hasInformation = Boolean(company || itemType || driver || phone);
  const hasDestination = Boolean(unit || recipient || gate || arrival || departure);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notifications.show({ color: "green", message: t.copied });
    } catch { notifications.show({ color: "red", message: t.copyFailed }); }
  };
  const changeStatus = async (next: "Arrived" | "Delivered" | "Returned") => {
    if (updating.current) return false;
    updating.current = true;
    try {
      const result = await update.mutateAsync({ id, values: { status: next } });
      if (result.status !== next) {
        setFeedback({ text: t.unexpectedStatus, error: true });
        setReturnError(t.unexpectedStatus);
        return false;
      }
      setFeedback({ text: t.updated });
      return true;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : t.updateFailed;
      setFeedback({ text: message, error: true });
      setReturnError(message);
      return false;
    } finally { updating.current = false; }
  };
  const returnDelivery = async () => {
    setReturnError("");
    if (await changeStatus("Returned")) {
      focusAfterReturn.current = true;
      setConfirmReturn(false);
    }
  };
  const actionButtons = <>
    <Button component={Link} href="/dashboard/visitors/delivery/create" className={`${styles.createButton} ${deliveryStyles.createAction}`} variant="default" leftSection={<IconTruck size={18} />}>{t.create}</Button>
    <Button component={Link} href={`/dashboard/visitors/delivery/${encodeURIComponent(id)}/edit`} className={`${styles.editButton} ${deliveryStyles.editAction}`} variant="default" leftSection={<IconEdit size={18} />}>{t.edit}</Button>
    {status && <Button className={`${styles.primaryButton} ${deliveryStyles.statusAction}`} data-delivery-status-action
      leftSection={status === "Arrived" ? <IconCircleCheck size={18} /> : <IconRefresh size={18} />}
      loading={update.isPending && !confirmReturn} disabled={update.isPending && confirmReturn}
      onClick={() => void changeStatus(status === "Arrived" ? "Delivered" : "Arrived")}>{status === "Arrived" ? t.markDelivered : t.markArrived}</Button>}
    {status === "Arrived" && <Button type="button" variant="default" className={`${styles.editButton} ${deliveryStyles.returnAction}`} leftSection={<IconRefresh size={18} />}
      disabled={update.isPending} onClick={() => { setReturnError(""); setConfirmReturn(true); }}>{t.markReturned}</Button>}
  </>;
  const eventTitle: Record<DeliveryEvent["kind"], string> = { created: t.createdEvent, arrival: t.arrivalEvent, departure: t.departureEvent };

  return <div ref={pageRef} className={`${styles.page} ${deliveryStyles.page}`} lang={lang === "mm" ? "my" : "en"}>
    <section className={styles.hero} aria-labelledby="delivery-detail-title">
      <VisitorBreadcrumb items={[{ label: t.visitor, href: "/dashboard/overview/visitors" }, { label: t.directory, href: "/dashboard/visitors/delivery" }, { label: `${t.delivery}${code ? " " + code : ""}` }]} />
      <div className={`${styles.heading} ${deliveryStyles.heading}`}>
        <div className={styles.headingText}>
          <div className={styles.titleLine}>
            <h1 id="delivery-detail-title"><span className={styles.desktopOnly}>{t.title}</span><span className={styles.mobileOnly}>{t.delivery}{code ? " " + code : ""}</span></h1>
            {code && <span className={styles.codeChip}>{code}</span>}
            {status && <span className={styles.desktopOnly}><Status status={status} lang={lang} dot /></span>}
          </div>
          {loggedAt && <p className={styles.desktopSubtitle}>{t.logged} {formatTimestamp(loggedAt)}</p>}
          {(company || itemType) && <p className={styles.mobileSubtitle}>{[company, itemType].filter(Boolean).join(" · ")}</p>}
        </div>
        {status && <span className={styles.mobileStatus}><Status status={status} lang={lang} /></span>}
        <div className={styles.desktopActions}>{actionButtons}</div>
      </div>
      {feedback && <div className={`${styles.feedback} ${feedback.error ? styles.feedbackError : ""}`} role={feedback.error ? "alert" : "status"}>
        <IconCircleCheck size={18} aria-hidden="true" /><span>{feedback.text}</span>
        <ActionIcon variant="subtle" color="gray" aria-label={t.dismiss} onClick={() => setFeedback(null)}><IconX size={16} /></ActionIcon>
      </div>}
    </section>

    <div className={styles.content}>
      <SectionCard title={t.summary} ariaLabel={t.summary} icon={<IconTruck size={18} />}
        actions={status && <Status status={status} lang={lang} />} bodyClassName={deliveryStyles.summaryBody} compactOnMobile>
        <div className={deliveryStyles.summaryFrame} aria-hidden="true"><IconTruck size={96} stroke={1.5} /></div>
        {(code || company) && <div className={deliveryStyles.summaryText}>{code && <strong>{code}</strong>}{company && <p>{company}</p>}</div>}
        {code && <div className={`${styles.qrUtilities} ${deliveryStyles.utilities}`} data-single>
          <Button variant="default" className={styles.utilityButton} leftSection={<IconCopy size={16} />} onClick={() => void copy(code)}>{t.copyId}</Button>
        </div>}
      </SectionCard>

      <div className={styles.details}>
        {hasInformation && <SectionCard variant="detail" headingId="delivery-information-title" title={t.information} icon={<IconTruck size={18} />} iconTone="pink">
          <dl className={styles.fields}>
            {company && <Field label={t.company}>{company}</Field>}
            {itemType && <Field label={t.item}>{itemType}</Field>}
            {driver && <Field label={t.driver}>{driver}</Field>}
            {phone && <Field label={t.phone}><span className={styles.phoneRow}>
              <span className={styles.phoneNumber}><IconPhone size={16} aria-hidden="true" /><span className={styles.mono}>{phone}</span></span>
              <span className={styles.phoneActions}>
                <Button variant="default" className={styles.phoneCopy} leftSection={<IconCopy size={14} />} aria-label={t.copyPhone} onClick={() => void copy(phone)}>{t.copy}</Button>
                {phoneLink && /\d/.test(phoneLink) && <Button component="a" href={"tel:" + phoneLink} className={styles.phoneCall} leftSection={<IconPhone size={14} />} aria-label={t.call}><span className={styles.desktopOnly}>{t.call}</span></Button>}
              </span>
            </span></Field>}
          </dl>
        </SectionCard>}

        {hasDestination && <SectionCard variant="detail" headingId="delivery-recipient-title" title={t.recipient} icon={<IconBuilding size={18} />} iconTone="blue">
          <dl className={styles.fields}>
            {unit && <Field label={t.unit}>{unitHref ? <Link href={unitHref} className={`${styles.mono} ${deliveryStyles.unitLink}`}>{unit}</Link> : unit}</Field>}
            {recipient && <Field label={t.recipientName}>{recipient}</Field>}
            {gate && <Field label={t.gate}>{gate}</Field>}
            {(arrival || departure) && <div className={`${styles.dateFields} ${unit || recipient || gate ? styles.divided : ""}`}>
              {arrival && <Field label={t.arrival}><span className={styles.inlineValue}><IconCalendar className={styles.dateIcon} size={16} aria-hidden="true" /><span className={styles.mono}>{arrival}</span></span></Field>}
              {departure && <Field label={t.departure}><span className={styles.inlineValue}><IconCalendar className={styles.dateIcon} size={16} aria-hidden="true" /><span className={styles.mono}>{departure}</span></span></Field>}
            </div>}
          </dl>
        </SectionCard>}

        {timeline.length > 0 && <SectionCard variant="detail" headingId="delivery-timeline-title"
          title={<><span className={styles.desktopOnly}>{t.timeline}</span><span className={styles.mobileOnly}>{t.mobileTimeline}</span></>}
          icon={<IconHistory size={18} />} iconTone="gray">
          <ol className={styles.timeline}>{timeline.map((event) => <li key={event.kind}>
            <span className={`${styles.eventDot} ${event.kind === "departure" ? styles.eventSuccess : ""}`} aria-hidden="true" />
            <div><strong>{eventTitle[event.kind]}</strong><span>{formatTimestamp(event.timestamp)}</span></div>
          </li>)}</ol>
        </SectionCard>}
      </div>
    </div>

    <div className={`${styles.mobileActions} ${deliveryStyles.mobileActions}`}>{actionButtons}</div>
    <AdminModal opened={confirmReturn} onClose={() => { if (!update.isPending) setConfirmReturn(false); }} title={t.confirmTitle} subtitle={t.confirmSubtitle}
      closeLabel={t.close} closeDisabled={update.isPending} lang={lang === "mm" ? "my" : "en"}
      onExitTransitionEnd={() => {
        if (!focusAfterReturn.current) return;
        focusAfterReturn.current = false;
        Array.from(pageRef.current?.querySelectorAll<HTMLButtonElement>("[data-delivery-status-action]") ?? [])
          .find((button) => button.getClientRects().length > 0)?.focus();
      }}>
      {(code || company) && <div className={deliveryStyles.confirmContext}>{code && <span className={deliveryStyles.confirmCode}>{code}</span>}{company && <span className={deliveryStyles.confirmCompany}>{company}</span>}</div>}
      <div className={deliveryStyles.confirmBody}><p>{t.confirmMessage}</p>{returnError && <p className={deliveryStyles.confirmError} role="alert">{returnError}</p>}</div>
      <AdminModalFooter className={deliveryStyles.confirmFooter}>
        <Button type="button" variant="default" className={deliveryStyles.confirmCancel} disabled={update.isPending} onClick={() => setConfirmReturn(false)}>{t.cancel}</Button>
        <Button type="button" className={deliveryStyles.confirmAction} loading={update.isPending} onClick={() => void returnDelivery()}>{t.markReturned}</Button>
      </AdminModalFooter>
    </AdminModal>
  </div>;
}
