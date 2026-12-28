"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActionIcon, Button } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconBuilding, IconCalendar, IconCar, IconCircleCheck,
  IconCopy, IconDownload, IconEdit, IconHistory, IconPhone, IconQrcode,
  IconRefresh, IconShieldCheck, IconUser, IconUserPlus, IconX,
} from "@tabler/icons-react";
import { SectionCard } from "@/components/ui/section-card";
import { ReactivatePassModal } from "@/components/visitor/reactivate-pass-modal";
import { DetailPanels } from "@/components/admin-ui/detail-panels";
import { PropertyLink } from "@/components/property/property-detail";
import { downloadVisitorPassQr, VisitorPassQrCode } from "@/components/visitor/visitor-pass-qr-code";
import { useTranslation } from "@/hooks/useTranslation";
import { detailText, visitorPassOptionalDetails, visitorPassValidityLabel } from "@/lib/admin-ui/visitor-pass-detail";
import { ApiError } from "@/lib/client/api";
import { useResourceItem, useResourceMutations } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "./visitor-pass-detail.module.css";

const labels = {
  en: {
    visitor: "Visitor", registration: "Visitors", pass: "Pass", title: "Visitor Pass Detail",
    registered: "Registered", create: "Create Visitor", edit: "Edit Details",
    reactivate: "Reactivate Pass", revoke: "Revoke Pass", qr: "Entry Pass QR", validWindow: "Valid window",
    from: "From", to: "to", remaining: "Remaining Uses", entries: "entries", of: "of",
    zones: "Authorized Zones", copyId: "Copy ID", download: "Download QR", information: "Visitor Information",
    verified: "ID Verified", fullName: "Full Name", contact: "Contact Number", mobileContact: "Contact", purpose: "Purpose of Visit", mobilePurpose: "Purpose",
    vehicle: "Vehicle Registration", mobileVehicle: "Vehicle", notes: "Security & Guard Notes", mobileNotes: "Guard Notes",
    hostValidity: "Host & Validity", hostUnit: "Host Unit", hostName: "Host Name",
    validFrom: "Valid From", validTo: "Valid To", timeline: "Entry & Activity Timeline",
    mobileTimeline: "Activity Timeline", created: "Pass Created", auditId: "Audit ID",
    copied: "Copied to clipboard.", copyFailed: "Could not copy to clipboard.", downloadFailed: "Could not download the QR code.",
    saved: "Pass details updated.", reactivated: "The pass has been reactivated.", revoked: "The pass has been revoked.",
    notActive: "The pass was updated, but its status is not active. Please check its validity.",
    error: "The pass could not be updated.", notFound: "Pass not found.", loadFailed: "The pass could not be loaded.",
    retry: "Try again", back: "Back to Visitors", loading: "Loading pass details…",
    confirmTitle: "Revoke this pass?", confirmRevoke: "The visitor will no longer be able to enter with this pass.",
    cancel: "Cancel", confirm: "Revoke Pass", call: "Call", copy: "Copy", copyPhone: "Copy phone number",
  },
  mm: {
    visitor: "ဧည့်သည်", registration: "ဧည့်သည်များ", pass: "ဝင်ခွင့်", title: "ဧည့်သည်ဝင်ခွင့် အသေးစိတ်",
    registered: "မှတ်ပုံတင်ချိန်", create: "ဧည့်သည်အသစ်ထည့်ရန်", edit: "အသေးစိတ်ပြင်ရန်",
    reactivate: "ပြန်လည်ဖွင့်ရန်", revoke: "ဝင်ခွင့်ပယ်ဖျက်ရန်", qr: "ဝင်ခွင့် QR ကုဒ်", validWindow: "သက်တမ်း",
    from: "မှ", to: "အထိ", remaining: "ကျန်ရှိသောအကြိမ်", entries: "ကြိမ်", of: "အနက်",
    zones: "ဝင်ခွင့်ရှိသောနေရာများ", copyId: "ID ကူးရန်", download: "QR သိမ်းရန်", information: "ဧည့်သည်အချက်အလက်",
    verified: "အထောက်အထားစစ်ပြီး", fullName: "အမည်အပြည့်အစုံ", contact: "ဆက်သွယ်ရန်ဖုန်း", mobileContact: "ဆက်သွယ်ရန်ဖုန်း", purpose: "လာရောက်ရသည့်အကြောင်း", mobilePurpose: "ရည်ရွယ်ချက်",
    vehicle: "ယာဉ်နံပါတ်", mobileVehicle: "ယာဉ်နံပါတ်", notes: "လုံခြုံရေးမှတ်ချက်", mobileNotes: "လုံခြုံရေးမှတ်ချက်",
    hostValidity: "အိမ်ရှင်နှင့် သက်တမ်း", hostUnit: "အိမ်ရှင်ယူနစ်", hostName: "အိမ်ရှင်အမည်",
    validFrom: "စတင်ရက်နှင့် အချိန်", validTo: "ကုန်ဆုံးရက်နှင့် အချိန်", timeline: "ဝင်ထွက်မှုနှင့် လုပ်ဆောင်ချက်များ",
    mobileTimeline: "လုပ်ဆောင်ချက်မှတ်တမ်း", created: "ဝင်ခွင့်ဖန်တီးပြီး", auditId: "မှတ်တမ်း ID",
    copied: "ကူးယူပြီးပါပြီ။", copyFailed: "ကူးယူ၍မရပါ။", downloadFailed: "QR ကုဒ်ကို သိမ်း၍မရပါ။",
    saved: "ဝင်ခွင့်အချက်အလက် ပြင်ပြီးပါပြီ။", reactivated: "ဝင်ခွင့်ပြန်ဖွင့်ပြီးပါပြီ။", revoked: "ဝင်ခွင့်ပယ်ဖျက်ပြီးပါပြီ။",
    notActive: "ပြင်ဆင်ပြီးသော်လည်း ဝင်ခွင့်မဖွင့်ရသေးပါ။ သက်တမ်းကို စစ်ဆေးပါ။",
    error: "ဝင်ခွင့်အချက်အလက် ပြင်၍မရပါ။", notFound: "ဝင်ခွင့်မှတ်တမ်း မတွေ့ပါ။", loadFailed: "ဝင်ခွင့်မှတ်တမ်းကို ဖွင့်၍မရပါ။",
    retry: "ထပ်ကြိုးစားရန်", back: "ဧည့်သည်စာရင်းသို့", loading: "ဝင်ခွင့်အချက်အလက် ရယူနေသည်…",
    confirmTitle: "ဝင်ခွင့်ပယ်ဖျက်မလား။", confirmRevoke: "ဤဝင်ခွင့်ဖြင့် ဧည့်သည် ထပ်မံဝင်ရောက်နိုင်တော့မည် မဟုတ်ပါ။",
    cancel: "မလုပ်တော့ပါ", confirm: "ဝင်ခွင့်ပယ်ဖျက်ရန်", call: "ဖုန်းခေါ်ရန်", copy: "ကူးရန်", copyPhone: "ဖုန်းနံပါတ်ကူးရန်",
  },
};

function Status({ status, dot = false }: { status: string; dot?: boolean }) {
  const key = status.toLowerCase();
  const tone = key === "active" ? styles.success : key === "expired" ? styles.error : key === "pending" ? styles.warning : styles.neutral;
  return <span className={[styles.status, tone].join(" ")}>{dot && <span className={styles.statusDot} aria-hidden="true" />}{status}</span>;
}

function Field({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return <div className={[styles.field, className].join(" ")}><dt>{label}</dt><dd>{children}</dd></div>;
}

function ResponsiveLabel({ desktop, mobile }: { desktop: string; mobile: string }) {
  return <><span className={styles.desktopOnly}>{desktop}</span><span className={styles.mobileOnly}>{mobile}</span></>;
}

function formatTimestamp(value: string) {
  try {
    const date = appDayjs(value);
    return date.isValid() ? date.format("YYYY-MM-DD · hh:mm A") + " MMT" : value;
  } catch {
    return value;
  }
}

export default function VisitorRegistrationDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const { data: item, isLoading, error, refetch } = useResourceItem("visitor-passes", id);
  const { update } = useResourceMutations("visitor-passes");
  const [reactivating, setReactivating] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  if (isLoading) return <div className={styles.page}><p className={styles.message} role="status">{t.loading}</p></div>;
  if (!item) return <div className={styles.page}><div className={styles.empty} role="alert">
    <p>{error instanceof ApiError && error.status === 404 ? t.notFound : t.loadFailed}</p>
    {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => refetch()}>{t.retry}</Button>}
    <Button component={Link} href="/dashboard/visitors/registration" variant="subtle" color="red">{t.back}</Button>
  </div></div>;

  const code = detailText(item.code);
  const doorQr = item.doorQr;
  const name = detailText(item.visitor);
  const phone = detailText(item.phone);
  const type = detailText(item.type);
  const status = detailText(item.status);
  const purpose = detailText(item.purpose);
  const vehicle = detailText(item.vehicleNo);
  const hostUnit = detailText(item.hostUnit);
  const hostName = detailText(item.hostName);
  const from = visitorPassValidityLabel(item, "validFrom");
  const to = visitorPassValidityLabel(item, "validTo");
  const registeredAt = detailText(item.registeredAt);
  const optional = visitorPassOptionalDetails(item);
  const phoneLink = phone?.replace(/[^\d+]/g, "");
  const hasVisitor = !!(name || phone || purpose || vehicle || optional.guardNotes || optional.idVerified);
  const hasHost = !!(hostUnit || hostName);
  const hasDates = !!(from || to);
  const timeline = [...optional.activityEvents];
  if (optional.createdAt && !timeline.some((event) => event.kind?.toLowerCase() === "created")) {
    timeline.push({ title: t.created, timestamp: optional.createdAt, kind: "created" });
  }

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notifications.show({ color: "green", message: t.copied });
    } catch {
      notifications.show({ color: "red", message: t.copyFailed });
    }
  };
  const downloadQr = async () => {
    try {
      await downloadVisitorPassQr(qrRef.current, code ?? undefined, doorQr);
    } catch {
      setFeedback({ text: t.downloadFailed, error: true });
    }
  };
  const updatePass = async (values: Record<string, unknown>, action: "reactivate" | "revoke") => {
    const result = await update.mutateAsync({ id, values });
    setFeedback(action === "reactivate" && result.status !== "Active"
      ? { text: t.notActive, error: true }
      : { text: action === "reactivate" ? t.reactivated : t.revoked });
  };
  const updatePassWithFeedback = async (values: Record<string, unknown>, action: "reactivate" | "revoke") => {
    try {
      await updatePass(values, action);
    } catch (reason) {
      setFeedback({ text: reason instanceof Error ? reason.message : t.error, error: true });
    }
  };
  const canRevoke = status === "Active" || (doorQr && status === "Checked In");
  const onStatusAction = () => {
    if (canRevoke) {
      modals.openConfirmModal({
        title: t.confirmTitle, centered: true, children: <p>{t.confirmRevoke}</p>,
        labels: { confirm: t.confirm, cancel: t.cancel }, confirmProps: { color: "red" },
        onConfirm: () => updatePassWithFeedback({ status: "Revoked" }, "revoke"),
      });
      return;
    }
    const start = detailText(item._raw?.validFrom);
    const end = detailText(item._raw?.validTo);
    const now = Date.now();
    if (start && end && +appDayjs(start) <= now && +appDayjs(end) > now) {
      void updatePassWithFeedback({ status: "Active" }, "reactivate");
    } else {
      setReactivating(true);
    }
  };
  const actionButtons = <>
    <Button data-page-action="create" component={Link} href="/dashboard/visitors/registration/create" className={styles.createButton} variant="default" leftSection={<IconUserPlus size={18} />}>{t.create}</Button>
    <Button data-page-action="edit" component={Link} href={`/dashboard/visitors/registration/${encodeURIComponent(id)}/edit`} className={styles.editButton} variant="default" leftSection={<IconEdit size={18} />}>{t.edit}</Button>
    {status && (!doorQr || canRevoke) && <Button className={styles.primaryButton} leftSection={canRevoke ? <IconX size={18} /> : <IconRefresh size={18} />}
      loading={update.isPending} onClick={onStatusAction}>{canRevoke ? t.revoke : t.reactivate}</Button>}
  </>;

  return <div className={styles.page}>
    <DetailPanels title={t.title} breadcrumbs={[{ label: t.visitor, href: "/dashboard/overview/visitors" }, { label: t.registration, href: "/dashboard/visitors/registration" }, { label: `${t.pass}${code ? " " + code : ""}` }]}
      subtitle={[code, name, type, registeredAt && t.registered + " " + registeredAt].filter(Boolean).join(" · ")}
      actions={<div className={styles.desktopActions}>{actionButtons}</div>}
      cards={[
        { label: lang === "mm" ? "အခြေအနေ" : "Status", value: status ? <span className={styles.summaryStatus}><Status status={status} dot /></span> : "—" },
        { label: t.hostUnit, value: <PropertyLink resource="units" id={item._raw.hostUnitId} label={hostUnit} /> },
        { label: t.validFrom, value: from || "—" }, { label: t.validTo, value: to || "—" },
      ]}
      notice={feedback && <div className={[styles.feedback, feedback.error ? styles.feedbackError : ""].join(" ")} role={feedback.error ? "alert" : "status"}>
        <IconCircleCheck size={18} aria-hidden="true" /><span>{feedback.text}</span>
        <ActionIcon variant="subtle" color="gray" aria-label="Dismiss" onClick={() => setFeedback(null)}><IconX size={16} /></ActionIcon>
      </div>}
      panels={timeline.length ? [{ id: "timeline", label: t.timeline, content: (
        <SectionCard variant="detail" headingId="timeline-title" title={<><span className={styles.desktopOnly}>{t.timeline}</span><span className={styles.mobileOnly}>{t.mobileTimeline}</span></>} icon={<IconHistory size={18} />} iconTone="gray"
          actions={optional.auditId && <span className={styles.audit}><span className={styles.desktopOnly}>{t.auditId} · </span>{optional.auditId}</span>}>
          <ol className={styles.timeline}>{timeline.map((event, index) => <li key={event.title + event.timestamp + index}>
            <span className={[styles.eventDot, event.kind?.toLowerCase().includes("expired") ? styles.eventError : event.kind?.toLowerCase().includes("check") ? styles.eventSuccess : ""].join(" ")} aria-hidden="true" /><div><strong>{event.title}</strong><span>{formatTimestamp(event.timestamp)}</span>{event.description && <p>{event.description}</p>}</div>
          </li>)}</ol>
        </SectionCard>
      ) }] : []}>
      <div className={styles.content}>
        <SectionCard variant="detail" iconTone="pink" title={t.qr} ariaLabel={t.qr} icon={<IconQrcode size={18} />} actions={type && <span className={styles.typeBadge}>{type}</span>}
          bodyClassName={styles.qrBody} compactOnMobile>
            {code && <div className={styles.qrFrame} ref={qrRef}>
              <VisitorPassQrCode code={code} doorQr={doorQr} size={196} label={t.qr + " " + code} />
            </div>}
            {(code || status || hasDates) && <div className={styles.passSummary}>
              <div>{code && <strong className={styles.mono}>{code}</strong>}{status && <Status status={status} />}</div>
              {hasDates && <p>{t.validWindow}: {from && to ? from + " " + t.to + " " + to : from ? t.from + " " + from : t.to + " " + to}</p>}
            </div>}
            {(optional.remainingUses !== undefined || optional.authorizedZones.length > 0) && <div className={styles.qrExtras}>
              {optional.remainingUses !== undefined && <div className={styles.usage}><span className={styles.fieldLabel}>{t.remaining}</span><span className={styles.mono}>{optional.remainingUses}{optional.totalUses !== undefined ? " " + t.of + " " + optional.totalUses : ""} {t.entries}</span></div>}
              {optional.authorizedZones.length > 0 && <div className={styles.zones}><span className={styles.fieldLabel}>{t.zones}</span><div>{optional.authorizedZones.map((zone, index) => <span className={styles.zone} key={zone + index}>{zone}</span>)}</div></div>}
            </div>}
            {code && <div className={styles.qrUtilities}>
              <Button variant="default" className={styles.utilityButton} leftSection={<IconCopy size={16} />} onClick={() => copy(code)}>{t.copyId}</Button>
              {(!doorQr || doorQr.status === "ready") && <Button variant="default" className={styles.utilityButton} leftSection={<IconDownload size={16} />} onClick={downloadQr}>{t.download}</Button>}
            </div>}
        </SectionCard>

        <div className={styles.details}>
          {hasVisitor && <SectionCard variant="detail" headingId="visitor-info-title" title={t.information} icon={<IconUser size={18} />} iconTone="pink"
            actions={optional.idVerified && <div className={styles.headerBadges}><span className={[styles.status, styles.success].join(" ")}><IconShieldCheck size={13} />{t.verified}</span></div>}>
            <dl className={styles.fields}>
              {name && <Field label={t.fullName}>{name}</Field>}
              {phone && <Field label={<ResponsiveLabel desktop={t.contact} mobile={t.mobileContact} />}><span className={styles.phoneRow}>
                <span className={styles.phoneNumber}><IconPhone size={16} aria-hidden="true" /><span className={styles.mono}>{phone}</span></span>
                <span className={styles.phoneActions}>
                  <Button variant="default" className={styles.phoneCopy} leftSection={<IconCopy size={14} />} aria-label={t.copyPhone} onClick={() => copy(phone)}>{t.copy}</Button>
                  {phoneLink && /\d/.test(phoneLink) && <Button component="a" href={"tel:" + phoneLink} className={styles.phoneCall} leftSection={<IconPhone size={14} />} aria-label={t.call}><span className={styles.desktopOnly}>{t.call}</span></Button>}
                </span>
              </span></Field>}
              {purpose && <Field label={<ResponsiveLabel desktop={t.purpose} mobile={t.mobilePurpose} />}><span className={styles.purpose}>{purpose}</span></Field>}
              {vehicle && <Field label={<ResponsiveLabel desktop={t.vehicle} mobile={t.mobileVehicle} />}><span className={styles.inlineValue}><IconCar className={styles.vehicleIcon} size={16} aria-hidden="true" /><span className={[styles.mono, styles.vehicleValue].join(" ")}>{vehicle}</span></span></Field>}
              {optional.guardNotes && <Field className={styles.notes} label={<ResponsiveLabel desktop={t.notes} mobile={t.mobileNotes} />}><span>{optional.guardNotes}</span></Field>}
            </dl>
          </SectionCard>}

          {(hasHost || hasDates) && <SectionCard variant="detail" headingId="host-validity-title" title={t.hostValidity} icon={<IconBuilding size={18} />} iconTone="pink">
            <dl className={styles.fields}>
              {hostUnit && <Field label={t.hostUnit}><PropertyLink resource="units" id={item._raw.hostUnitId} label={hostUnit} /></Field>}
              {hostName && <Field className={styles.hostName} label={t.hostName}><PropertyLink resource="residents/directory" id={item.hostResidentId} label={hostName} /></Field>}
              {hasDates && <div className={[styles.dateFields, hasHost ? styles.divided : ""].join(" ")}>
                {from && <Field label={t.validFrom}><span className={styles.inlineValue}><IconCalendar className={styles.dateIcon} size={16} aria-hidden="true" /><span className={styles.mono}>{from}</span></span></Field>}
                {to && <Field label={t.validTo}><span className={styles.inlineValue}><IconCalendar className={styles.dateIcon} size={16} aria-hidden="true" /><span className={styles.mono}>{to}</span></span></Field>}
              </div>}
            </dl>
          </SectionCard>}
      </div>
    </div>
    </DetailPanels>
    <div className={styles.mobileActions}>{actionButtons}</div>
    <ReactivatePassModal
      opened={reactivating}
      onClose={() => setReactivating(false)}
      pass={{ id, code, visitor: name, type, hostUnit }}
      loading={update.isPending}
      onReactivate={(validity) => updatePass({ status: "Active", ...validity }, "reactivate")}
    />
  </div>;
}
