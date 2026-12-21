import Link from "next/link";
import {
  IconBuilding, IconBuildingEstate, IconChartBar, IconCircleCheck, IconCircleX,
  IconClipboardList, IconClock, IconClockExclamation, IconDoor, IconDoorEnter,
  IconDoorExit, IconFileInvoice, IconHome, IconKey, IconPackage, IconPackageExport,
  IconQrcode, IconReceipt, IconStack, IconTools, IconTruck, IconUserCheck, IconUsers, IconWallet,
  IconBriefcase, IconCalendar, IconCalendarEvent, IconCash, IconDeviceFloppy,
  IconFileText, IconFlag, IconMapPin, IconScale, IconSpeakerphone, IconTag,
} from "@tabler/icons-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./statistic-cards.module.css";

const metricIcons: Record<string, typeof IconStack> = {
  records: IconClipboardList, buildings: IconBuilding, floors: IconStack, units: IconDoor,
  facilities: IconBuildingEstate, residents: IconUsers, owners: IconHome, tenants: IconKey,
  Active: IconCircleCheck, Inactive: IconCircleX, Empty: IconDoor, Available: IconDoor,
  Occupied: IconUsers, Open: IconDoorEnter, Closed: IconDoorExit, Maintenance: IconTools,
  "Under Maintenance": IconTools, Approved: IconUserCheck, Completed: IconCircleCheck,
  Pending: IconClock, Rejected: IconCircleX, Expired: IconClockExclamation,
  passes: IconQrcode, entry: IconDoorEnter, deliveries: IconPackage, arrived: IconTruck,
  delivered: IconPackageExport, All: IconFileInvoice, Paid: IconReceipt, Unpaid: IconClock,
  Overdue: IconClockExclamation, occupancy: IconBuilding, revenue: IconWallet, efficiency: IconChartBar,
  status: IconCircleCheck, priority: IconFlag, registered: IconCalendarEvent, taskCount: IconClipboardList,
  department: IconBuilding, position: IconBriefcase, joinDate: IconCalendar,
  capacity: IconUsers, type: IconTag, date: IconCalendar, session: IconClock, guests: IconUsers,
  documentType: IconFileText, size: IconDeviceFloppy, audience: IconUsers, expiresAt: IconCalendarEvent,
  channel: IconSpeakerphone, unit: IconDoor, totalUnits: IconBuilding, occupied: IconHome,
  rate: IconChartBar, requests: IconClipboardList, orders: IconTools, cost: IconCash,
  totalAmount: IconWallet, balance: IconScale, collected: IconReceipt, totalVisitors: IconUsers, mostVisited: IconMapPin,
};

export type StatisticCard = { metric?: string; icon?: ReactNode; href?: string; label: string; value: ReactNode; note?: ReactNode; tone?: string; description?: ReactNode; footer?: ReactNode };
export type StatisticCardClasses = { container: string; card: string; label: string; valueRow: string; value?: string; badge: string };

const defaultClasses: StatisticCardClasses = { container: styles.summary, card: styles.card, label: styles.label, valueRow: styles.valueRow, badge: styles.badge };

export function StatisticCards({ cards, classes = defaultClasses }: { cards: StatisticCard[]; classes?: StatisticCardClasses }) {
  return <div className={classes.container} style={{ "--statistic-columns": Math.max(1, Math.min(cards.length, 4)) } as CSSProperties}>
    {cards.map((card) => {
      const Icon = card.metric ? metricIcons[card.metric] ?? IconClipboardList : null;
      const content = <>
      <span className={classes.label}>
        {(card.icon || Icon) && <span className={styles.icon} aria-hidden>{card.icon ?? (Icon && <Icon size={18} stroke={1.8} />)}</span>}
        {card.label}
      </span>
      <div className={classes.valueRow}><strong data-statistic-value className={classes.value}>{card.value}</strong>{card.note != null && <span className={`${classes.badge} ${(card.tone && styles[card.tone]) || card.tone || ""}`}>{card.note}</span>}</div>
      {card.description != null && <div className={styles.description}>{card.description}</div>}
      {card.footer != null && <div className={styles.footer}>{card.footer}</div>}
      </>;
      return card.href ? (
        <Link key={card.label} className={classes.card} href={card.href} prefetch={false}>{content}</Link>
      ) : <div className={classes.card} key={card.label}>{content}</div>;
    })}
  </div>;
}
