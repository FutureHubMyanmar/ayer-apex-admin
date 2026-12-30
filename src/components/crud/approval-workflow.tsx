"use client";

import { IconCheck, IconGitBranch, IconX } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { decisionPages } from "@/lib/page-actions";
import { SectionCard } from "@/components/ui/section-card";
import styles from "./approval-workflow.module.css";

const myanmar: Record<string, string> = {
  Pending: "စောင့်ဆိုင်းဆဲ", "Picked Up": "ကြိုဆိုပြီး", "In Progress": "ဆောင်ရွက်နေဆဲ", Arrived: "ရောက်ရှိပြီး",
  Submitted: "တင်သွင်းပြီး", Recorded: "စာရင်းသွင်းပြီး", "Awaiting approval": "အတည်ပြုရန် စောင့်ဆိုင်းဆဲ",
  Decision: "ဆုံးဖြတ်ချက်", Approved: "အတည်ပြုပြီး", Rejected: "ပယ်ချပြီး",
  Declined: "ငြင်းပယ်ပြီး", Cancelled: "ပယ်ဖျက်ပြီး", Completed: "ပြီးစီးပြီး",
  Failed: "မအောင်မြင်ပါ", Refunded: "ငွေပြန်အမ်းပြီး", Unavailable: "မရရှိနိုင်ပါ",
  "Management review": "စီမံခန့်ခွဲရေး အတည်ပြုချက်", "Service work": "ပြုပြင်ဆောင်ရွက်မှု",
  "Resident review": "နေထိုင်သူ အတည်ပြုချက်", "Rework requested": "ပြန်လည်ပြုပြင်ရန် တောင်းဆိုထားသည်",
};

type Rework = { id: string; code: string; status: string; complaintReason?: string; createdAt?: string };

export function ApprovalWorkflow({ resource, status, approvedAt, wasApproved, wasPickedUp, residentReview, reworks = [] }: {
  resource: string; status?: string; approvedAt?: string | null; residentReview?: boolean;
  reworks?: Rework[];
  wasPickedUp?: boolean;
  wasApproved?: boolean;
}) {
  const mm = useTranslation().lang === "mm";
  if ((!decisionPages.has(resource) && resource !== "refunds" && resource !== "vip-visitors") || !status) return null;
  const service = resource === "maintenance-requests";
  const closed = ["Cancelled", "Declined", "Rejected", "Unavailable"].includes(status);
  const pending = status === "Pending";
  const outcome = status === "Confirmed" ? "Approved" : status;
  let stages = [resource === "payments" ? "Recorded" : "Submitted", "Awaiting approval", pending ? "Decision" : outcome];
  let current = pending ? 1 : 2;
  const tracksApproval = resource === "expenses" || resource === "refunds" || resource === "move-requests" || resource.endsWith("-bookings");
  if (tracksApproval) {
    const finalStage = resource === "expenses" ? "Paid" : "Completed";
    stages = [resource === "expenses" ? "Recorded" : "Submitted", "Awaiting approval"];
    if (wasApproved || pending || outcome === "Approved") stages.push("Approved");
    if (pending || outcome === "Approved") {
      current = pending ? 1 : stages.length - 1;
      stages.push(finalStage);
    } else {
      stages.push(outcome);
      current = stages.length - 1;
    }
  }
  if (service) {
    stages = ["Submitted", approvedAt ? "Approved" : "Management review"];
    if (closed) {
      stages.push(status);
      current = stages.length - 1;
    } else {
      stages.push(status === "Rework Requested" ? "Rework requested" : "Service work");
      if (residentReview) stages.push("Resident review");
      stages.push("Completed");
      current = status === "Completed" ? stages.length - 1 : status === "Done" && residentReview ? 3
        : approvedAt || status === "In Progress" || status === "Rework Requested" ? 2 : 1;
    }
  }
  const visit = resource === "vip-visitors";
  if (visit) {
    const finished = ["Completed", "Done"].includes(status);
    const activeVisit = ["Pending", "Picked Up", "In Progress", "Arrived"].includes(status);
    stages = activeVisit
      ? [status === "Arrived" ? status : "Pending", status === "In Progress" ? status : "Picked Up", "Completed"]
      : ["Pending", ...(wasPickedUp ? ["Picked Up"] : []), finished ? "Completed" : status];
    current = activeVisit ? stages.indexOf(status) : stages.length - 1;
  }
  const title = visit ? (mm ? "ဧည့်သည်ခရီးစဉ် အခြေအနေ" : "Visit progress") : mm ? "အတည်ပြုမှု အဆင့်များ" : "Approval workflow";
  const latestRound = reworks.length;
  return <SectionCard title={title} ariaLabel={title} variant="detail" icon={<IconGitBranch size={18} />}>
    <div className={styles.tracker}>
      <ol className={styles.steps} role="list">
        {stages.map((stage, index) => {
          const active = index === current;
          const reached = index <= current;
          const terminal = active && current === stages.length - 1;
          return <li key={index} className={styles.step} data-reached={reached} aria-current={active ? "step" : undefined}>
            <span className={styles.marker} aria-hidden="true">
              {terminal && (closed || status === "Failed") ? <IconX size={17} /> :
                index < current || terminal ? <IconCheck size={17} /> : index + 1}
            </span>
            <span className={styles.caption}>
              {mm ? myanmar[stage] ?? stage : stage}
              {service && latestRound > 0 && index === current && (index === 2 || stage === "Resident review") && !closed &&
                <span> · {mm ? "အကြိမ်" : "Round"} {latestRound}</span>}
              {active && <small>{mm ? "လက်ရှိအဆင့်" : "Current step"}</small>}
            </span>
          </li>;
        })}
      </ol>
      {service && reworks.length > 0 && <ol className={styles.rounds} aria-label={mm ? "ပြန်လည်ပြုပြင်မှုများ" : "Rework history"}>
        {reworks.map((task, index) => <li key={task.id}>
          <strong>{mm ? "ပြန်လည်ပြုပြင်မှု" : "Rework"} {index + 1}</strong>
          <span><Link className={styles.taskLink} href={`/dashboard/maintenance/orders/${encodeURIComponent(task.id)}?from=rework`}>{task.code}</Link> · {task.createdAt} · {mm ? ({
            Pending: "စောင့်ဆိုင်းဆဲ", "In Progress": "ပြုပြင်နေဆဲ", Completed: "ပြုပြင်ပြီး", Cancelled: "ပယ်ဖျက်ပြီး",
          } as Record<string, string>)[task.status] ?? task.status : task.status}</span>
          {task.complaintReason && <p>{task.complaintReason}</p>}
        </li>)}
      </ol>}
    </div>
  </SectionCard>;
}
