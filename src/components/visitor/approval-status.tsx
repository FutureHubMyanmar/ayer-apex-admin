import { approvalStatusLabel } from "@/components/admin-ui/visitor-approval-status-badge";
import detailStyles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
import listStyles from "./visitor-registration.module.css";
import styles from "./approval-status.module.css";

export function ApprovalStatus({ status, lang, detail = false, dot = false }: {
  status: string;
  lang: "en" | "mm";
  detail?: boolean;
  dot?: boolean;
}) {
  const tone = status === "Pending" ? listStyles.warning : status === "Approved" ? listStyles.success : status === "Rejected" ? listStyles.error : listStyles.neutral;
  return <span className={`${detail ? detailStyles.status : listStyles.statusBadge} ${tone} ${styles.badge}`}>
    {dot && <span className={detailStyles.statusDot} aria-hidden="true" />}
    {approvalStatusLabel(status, lang)}
  </span>;
}
