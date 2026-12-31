import type { CSSProperties, ReactNode } from "react";
import {
  IconAlertCircle, IconBuilding, IconCalendarCheck, IconCalendarOff, IconChartBar,
  IconChartLine, IconCircleCheck, IconClock, IconCreditCard, IconDoor, IconHourglassHigh,
  IconIdBadge, IconLogin, IconLogout, IconPackage, IconPercentage, IconReceipt, IconTools,
} from "@tabler/icons-react";
import dashboard from "../../executive.module.css";
import styles from "./overview.module.css";

const metrics: Record<string, { icon: typeof IconReceipt; color: string }> = {
  billed: { icon: IconReceipt, color: "primary" },
  collected: { icon: IconCreditCard, color: "green" },
  cash: { icon: IconCreditCard, color: "green" },
  outstanding: { icon: IconAlertCircle, color: "red" },
  occupied: { icon: IconBuilding, color: "amber" },
  bills: { icon: IconReceipt, color: "slate" },
  billingChange: { icon: IconChartLine, color: "amber" },
  collectionRate: { icon: IconPercentage, color: "amber" },
  overdue: { icon: IconClock, color: "red" },
  over90: { icon: IconHourglassHigh, color: "amber" },
  undated: { icon: IconCalendarOff, color: "slate" },
  units: { icon: IconBuilding, color: "slate" },
  occupancyRate: { icon: IconBuilding, color: "amber" },
  available: { icon: IconDoor, color: "green" },
  other: { icon: IconBuilding, color: "slate" },
  requests: { icon: IconTools, color: "slate" },
  completed: { icon: IconCircleCheck, color: "green" },
  open: { icon: IconTools, color: "red" },
  preventiveSchedules: { icon: IconCalendarCheck, color: "amber" },
  checkIns: { icon: IconLogin, color: "green" },
  checkOuts: { icon: IconLogout, color: "slate" },
  passes: { icon: IconIdBadge, color: "green" },
  deliveries: { icon: IconPackage, color: "amber" },
};

export function DashboardMetric({ measure, title, children, note, className, style }: {
  measure: string;
  title: string;
  children: ReactNode;
  note?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { icon: Icon, color } = metrics[measure] ?? { icon: IconChartBar, color: "slate" };
  return <section className={[dashboard.tile, styles.metric, className].filter(Boolean).join(" ")} style={style} aria-label={title}>
    <div className={dashboard.tileLabel}>
      <span className={dashboard.tileIcon} data-color={color}><Icon size={21} stroke={1.9} aria-hidden /></span>
      {title}
    </div>
    <div className={styles.amount}>{children}</div>
    {note && <small>{note}</small>}
  </section>;
}
