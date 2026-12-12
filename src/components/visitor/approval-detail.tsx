"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionIcon, Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBuilding, IconCalendar, IconCircleCheck, IconCopy, IconHistory, IconShieldCheck, IconUser, IconX } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { SectionCard } from "@/components/ui/section-card";
import { ApprovalStatus } from "@/components/visitor/approval-status";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { approvalTimeline, type ApprovalEvent } from "@/lib/admin-ui/approval-detail";
import { detailText } from "@/lib/admin-ui/visitor-pass-detail";
import { hostUnitDetailHref } from "@/lib/admin-ui/visitor-registration-columns";
import { APPROVAL_PATH, approvalReturnHref } from "@/lib/admin-ui/visitor-approval-nav";
import { ApiError } from "@/lib/client/api";
import { useResourceItem, useResourceMutations } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
import sharedStyles from "./delivery-detail.module.css";
import approvalStyles from "./approval-detail.module.css";

const labels = {
  en: {
    visitorModule: "Visitor", directory: "Visitor Approvals", request: "Request", title: "Visitor Approval Detail", requested: "Requested",
    approve: "Approve Request", reject: "Reject Request",
    summary: "Approval Summary", copyId: "Copy ID", information: "Request Information", visitor: "Visitor Name", gate: "Entry Gate",
    purpose: "Purpose", officer: "Security Officer", notes: "Notes", hostDetails: "Host & Request Details", unit: "Host Unit", hostName: "Host Name", requestedAt: "Requested At",
    timeline: "Request & Activity Timeline", mobileTimeline: "Activity Timeline", createdEvent: "Request Created", requestedEvent: "Request Time Recorded",
    copied: "Copied to clipboard.", copyFailed: "Could not copy to clipboard.",
    approved: "Request approved.", rejected: "Request rejected.", failed: "The request could not be updated.", unexpected: "The request was updated, but its status did not change.",
    loading: "Loading approval details…", notFound: "Approval request not found.", loadFailed: "The approval request could not be loaded.", retry: "Try again", back: "Back to Approvals",
    rejectTitle: "Reject this request?", rejectSubtitle: "Confirm the request before changing its status.",
    rejectMessage: "The visitor will not be allowed through this gate.", cancel: "Cancel", close: "Close modal", dismiss: "Dismiss",
  },
  mm: {
    visitorModule: "ဧည့်သည်", directory: "ဧည့်သည်အတည်ပြုချက်များ", request: "တောင်းဆိုချက်", title: "ဧည့်သည်အတည်ပြုချက် အသေးစိတ်", requested: "တောင်းဆိုချိန်",
    approve: "တောင်းဆိုချက် အတည်ပြုရန်", reject: "တောင်းဆိုချက် ပယ်ချရန်",
    summary: "တောင်းဆိုချက်အကျဉ်း", copyId: "ID ကူးရန်", information: "တောင်းဆိုချက် အချက်အလက်", visitor: "ဧည့်သည်အမည်", gate: "ဝင်ပေါက်",
    purpose: "ရည်ရွယ်ချက်", officer: "လုံခြုံရေးတာဝန်ခံ", notes: "မှတ်ချက်", hostDetails: "အိမ်ရှင်နှင့် တောင်းဆိုချိန်", unit: "အိမ်ရှင်ယူနစ်", hostName: "အိမ်ရှင်အမည်", requestedAt: "တောင်းဆိုချိန်",
    timeline: "တောင်းဆိုချက် လုပ်ဆောင်ချက်မှတ်တမ်း", mobileTimeline: "လုပ်ဆောင်ချက်မှတ်တမ်း", createdEvent: "တောင်းဆိုချက် ဖန်တီးပြီး", requestedEvent: "တောင်းဆိုချိန် မှတ်တမ်းတင်ပြီး",
    copied: "ကူးယူပြီးပါပြီ။", copyFailed: "ကူးယူ၍မရပါ။",
    approved: "တောင်းဆိုချက် အတည်ပြုပြီးပါပြီ။", rejected: "တောင်းဆိုချက် ပယ်ချပြီးပါပြီ။", failed: "တောင်းဆိုချက်ကို ပြင်ဆင်၍မရပါ။", unexpected: "ပြင်ဆင်ပြီးသော်လည်း အခြေအနေ မပြောင်းလဲပါ။",
    loading: "တောင်းဆိုချက် အသေးစိတ် ရယူနေသည်…", notFound: "တောင်းဆိုချက် မတွေ့ပါ။", loadFailed: "တောင်းဆိုချက် ရယူ၍မရပါ။", retry: "ထပ်စမ်းရန်", back: "အတည်ပြုချက်စာရင်းသို့",
    rejectTitle: "တောင်းဆိုချက်ကို ပယ်ချမလား။", rejectSubtitle: "အခြေအနေမပြောင်းမီ အတည်ပြုပါ။",
    rejectMessage: "ဧည့်သည်ကို ဤဝင်ပေါက်မှ ဝင်ရောက်ခွင့် ပြုမည်မဟုတ်ပါ။", cancel: "မလုပ်တော့ပါ", close: "ပိတ်ရန်", dismiss: "ပိတ်ရန်",
  },
} as const;

function Field({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return <div className={`${styles.field} ${className}`}><dt>{label}</dt><dd>{children}</dd></div>;
}

function formatTimestamp(value: string) {
  try {
    const date = appDayjs(value);
    return date.isValid() ? date.format("YYYY-MM-DD · hh:mm A") + " MMT" : value;
  } catch { return value; }
}

export function ApprovalDetail({ id }: { id: string }) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const router = useRouter();
  const { data: item, isLoading, error, refetch } = useResourceItem("visitor-approvals", id);
  const { update } = useResourceMutations("visitor-approvals");
  const [listHref, setListHref] = useState(APPROVAL_PATH);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [rejectError, setRejectError] = useState("");
  const updating = useRef(false);
  useEffect(() => { setListHref(approvalReturnHref()); }, []);

  if (isLoading) return <div className={styles.page}><p className={styles.message} role="status">{t.loading}</p></div>;
  if (!item) return <div className={styles.page}><div className={styles.empty} role="alert">
    <p>{error instanceof ApiError && error.status === 404 ? t.notFound : t.loadFailed}</p>
    {!(error instanceof ApiError && error.status === 404) && <Button variant="default" onClick={() => void refetch()}>{t.retry}</Button>}
    <Button component={Link} href={listHref} variant="subtle" color="red">{t.back}</Button>
  </div></div>;

  const code = detailText(item.code);
  const visitor = detailText(item.visitor);
  const status = detailText(item.status);
  const gate = detailText(item.gate);
  const purpose = detailText(item.purpose);
  const officer = detailText(item.securityOfficer);
  const notes = detailText(item.notes);
  const unit = detailText(item.hostUnit);
  const hostName = detailText(item.hostName);
  const requestedAt = detailText(item.requestedAt);
  const unitHref = hostUnitDetailHref(unit, item._raw?.hostUnitId);
  const hasInformation = Boolean(visitor || gate || purpose || officer || notes);
  const hasHost = Boolean(unit || hostName);
  const timeline = approvalTimeline(item);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notifications.show({ color: "green", message: t.copied });
    } catch { notifications.show({ color: "red", message: t.copyFailed }); }
  };
  const decide = async (next: "Approved" | "Rejected") => {
    if (updating.current) return false;
    updating.current = true;
    try {
      const result = await update.mutateAsync({ id, values: { status: next } });
      if (result.status !== next) {
        setFeedback({ text: t.unexpected, error: true });
        setRejectError(t.unexpected);
        return false;
      }
      notifications.show({ color: "green", message: next === "Approved" ? t.approved : t.rejected });
      router.push(listHref);
      return true;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : t.failed;
      setFeedback({ text: message, error: true });
      setRejectError(message);
      return false;
    } finally { updating.current = false; }
  };
  const reject = async () => {
    setRejectError("");
    if (await decide("Rejected")) setConfirmReject(false);
  };
  const approveButton = status === "Pending" ? <Button className={styles.primaryButton} leftSection={<IconCircleCheck size={18} />}
    loading={update.isPending && !confirmReject} disabled={update.isPending && confirmReject} onClick={() => void decide("Approved")}>{t.approve}</Button> : null;
  const eventTitle: Record<ApprovalEvent["kind"], string> = { created: t.createdEvent, requested: t.requestedEvent };
  const utilityCount = Number(Boolean(code)) + Number(status === "Pending");

  return <div className={`${styles.page} ${approvalStyles.page}`} lang={lang === "mm" ? "my" : "en"} data-has-actions={Boolean(approveButton) || undefined}>
    <section className={styles.hero} aria-labelledby="approval-detail-title">
      <VisitorBreadcrumb items={[{ label: t.visitorModule, href: "/dashboard/overview/visitors" }, { label: t.directory, href: listHref }, { label: `${t.request}${code ? " " + code : ""}` }]} />
      <div className={`${styles.heading} ${approvalStyles.heading}`}>
        <div className={styles.headingText}>
          <div className={styles.titleLine}>
            <h1 id="approval-detail-title"><span className={styles.desktopOnly}>{t.title}</span><span className={styles.mobileOnly}>{t.request}{code ? " " + code : ""}</span></h1>
            {code && <span className={styles.codeChip}>{code}</span>}
            {status && <span className={styles.desktopOnly}><ApprovalStatus status={status} lang={lang} detail dot /></span>}
          </div>
          {requestedAt && <p className={styles.desktopSubtitle}>{t.requested} {requestedAt}</p>}
          {(visitor || gate) && <p className={styles.mobileSubtitle}>{[visitor, gate].filter(Boolean).join(" · ")}</p>}
        </div>
        {status && <span className={styles.mobileStatus}><ApprovalStatus status={status} lang={lang} detail /></span>}
        {approveButton && <div className={styles.desktopActions}>{approveButton}</div>}
      </div>
      {feedback && <div className={`${styles.feedback} ${feedback.error ? styles.feedbackError : ""}`} role={feedback.error ? "alert" : "status"}>
        <IconCircleCheck size={18} aria-hidden="true" /><span>{feedback.text}</span>
        <ActionIcon variant="subtle" color="gray" aria-label={t.dismiss} onClick={() => setFeedback(null)}><IconX size={16} /></ActionIcon>
      </div>}
    </section>

    <div className={styles.content}>
      <SectionCard title={t.summary} ariaLabel={t.summary} icon={<IconShieldCheck size={18} />}
        actions={status && <ApprovalStatus status={status} lang={lang} detail />} bodyClassName={sharedStyles.summaryBody} compactOnMobile>
        <div className={sharedStyles.summaryFrame} aria-hidden="true"><IconShieldCheck size={96} stroke={1.5} /></div>
        {(code || visitor) && <div className={sharedStyles.summaryText}>{code && <strong>{code}</strong>}{visitor && <p>{visitor}</p>}</div>}
        {utilityCount > 0 && <div className={`${styles.qrUtilities} ${sharedStyles.utilities}`} data-single={utilityCount === 1 || undefined}>
          {code && <Button variant="default" className={styles.utilityButton} leftSection={<IconCopy size={16} />} onClick={() => void copy(code)}>{t.copyId}</Button>}
          {status === "Pending" && <Button variant="default" className={styles.utilityButton} leftSection={<IconX size={16} />}
            disabled={update.isPending} onClick={() => { setRejectError(""); setConfirmReject(true); }}>{t.reject}</Button>}
        </div>}
      </SectionCard>

      <div className={styles.details}>
        {hasInformation && <SectionCard variant="detail" headingId="approval-information-title" title={t.information} icon={<IconUser size={18} />} iconTone="pink">
          <dl className={styles.fields}>
            {visitor && <Field label={t.visitor}>{visitor}</Field>}
            {gate && <Field label={t.gate}>{gate}</Field>}
            {purpose && <Field label={t.purpose}><span className={styles.purpose}>{purpose}</span></Field>}
            {officer && <Field label={t.officer}>{officer}</Field>}
            {notes && <Field label={t.notes} className={styles.notes}><span>{notes}</span></Field>}
          </dl>
        </SectionCard>}

        {(hasHost || requestedAt) && <SectionCard variant="detail" headingId="approval-host-title" title={t.hostDetails} icon={<IconBuilding size={18} />} iconTone="blue">
          <dl className={styles.fields}>
            {unit && <Field label={t.unit}>{unitHref ? <Link href={unitHref} className={`${styles.mono} ${sharedStyles.unitLink}`}>{unit}</Link> : unit}</Field>}
            {hostName && <Field label={t.hostName}>{hostName}</Field>}
            {requestedAt && <div className={`${styles.dateFields} ${hasHost ? styles.divided : ""}`}>
              <Field label={t.requestedAt}><span className={styles.inlineValue}><IconCalendar className={styles.dateIcon} size={16} aria-hidden="true" /><span className={styles.mono}>{requestedAt}</span></span></Field>
            </div>}
          </dl>
        </SectionCard>}

        {timeline.length > 0 && <SectionCard variant="detail" headingId="approval-timeline-title"
          title={<><span className={styles.desktopOnly}>{t.timeline}</span><span className={styles.mobileOnly}>{t.mobileTimeline}</span></>}
          icon={<IconHistory size={18} />} iconTone="gray">
          <ol className={styles.timeline}>{timeline.map((event) => <li key={event.kind}>
            <span className={styles.eventDot} aria-hidden="true" /><div><strong>{eventTitle[event.kind]}</strong><span>{formatTimestamp(event.timestamp)}</span></div>
          </li>)}</ol>
        </SectionCard>}
      </div>
    </div>

    {approveButton && <div className={`${styles.mobileActions} ${approvalStyles.mobileActions}`}>{approveButton}</div>}
    <AdminModal opened={confirmReject} onClose={() => { if (!update.isPending) setConfirmReject(false); }} title={t.rejectTitle} subtitle={t.rejectSubtitle}
      closeLabel={t.close} closeDisabled={update.isPending} lang={lang === "mm" ? "my" : "en"}>
      {(code || visitor) && <div className={sharedStyles.confirmContext}>{code && <span className={sharedStyles.confirmCode}>{code}</span>}{visitor && <span className={sharedStyles.confirmCompany}>{visitor}</span>}</div>}
      <div className={sharedStyles.confirmBody}><p>{t.rejectMessage}</p>{rejectError && <p className={sharedStyles.confirmError} role="alert">{rejectError}</p>}</div>
      <AdminModalFooter className={sharedStyles.confirmFooter}>
        <Button type="button" variant="default" className={sharedStyles.confirmCancel} disabled={update.isPending} onClick={() => setConfirmReject(false)}>{t.cancel}</Button>
        <Button type="button" className={sharedStyles.confirmAction} loading={update.isPending} onClick={() => void reject()}>{t.reject}</Button>
      </AdminModalFooter>
    </AdminModal>
  </div>;
}
