import Link from "next/link";
import type { ReactNode } from "react";
import {
  IconWifi, IconDeviceTv, IconChevronRight,
  IconRouter, IconCalendar, IconMessage, IconSpeakerphone, IconBell, IconBroadcast, IconTruck, IconQrcode, IconUserCheck,
  IconArrowBackUp, IconBolt, IconChartBar, IconClock, IconTools,
  IconHistory, IconKey, IconBriefcase, IconBuilding, IconClipboardList, IconCreditCard,
  IconArrowsExchange, IconUser, IconBuildingEstate, IconDoor, IconFileText, IconFolder, IconReceipt, IconSettings, IconStack, IconUsers, IconWallet,
} from "@tabler/icons-react";
import stats from "@/components/admin-ui/statistic-cards.module.css";
import styles from "./overview-cards.module.css";

const icons: Record<string, typeof IconSettings> = {
  "saved-settings": IconSettings,
  aquara: IconRouter,
  "work-orders": IconTools,
  "preventive-tasks": IconCalendar,
  complaints: IconMessage,
  staff: IconBriefcase,
  attendance: IconUserCheck,
  shifts: IconClock,
  announcements: IconSpeakerphone,
  notices: IconBell,
  broadcasts: IconBroadcast,
  feedback: IconMessage,
  "visitor-approvals": IconUserCheck,
  deliveries: IconTruck,
  "visitor-passes": IconQrcode,
  residents: IconUser,
  "family-members": IconUsers,
  "move-requests": IconArrowsExchange,
  users: IconUsers,
  roles: IconKey,
  "access-logs": IconHistory,
  invoices: IconReceipt,
  payments: IconCreditCard,
  "maintenance-fees": IconTools,
  "utility-bills": IconBolt,
  "internet-bills": IconWifi,
  "entertainment-bills": IconDeviceTv,
  "late-fees": IconClock,
  refunds: IconArrowBackUp,
  expenses: IconWallet,
  "financial-reports": IconChartBar,
  buildings: IconBuilding,
  floors: IconStack,
  units: IconDoor,
  facilities: IconBuildingEstate,
  "maintenance-requests": IconClipboardList,
  visitors: IconUsers,
  documents: IconFolder,
  "unit-types": IconBuilding,
  "payment-methods": IconCreditCard,
  "payment-types": IconWallet,
  "document-types": IconFileText,
  "staff-types": IconBriefcase,
  "resident-types": IconUsers,
  "utility-bill-types": IconReceipt,
  "request-types": IconClipboardList,
};

export type OverviewCardData = {
  id?: string;
  title?: string;
  href?: string;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon?: typeof IconSettings;
  active?: boolean;
  description?: string;
  tone?: string;
  iconColor?: "blue" | "green" | "red" | "amber" | "purple" | "slate" | "teal" | "orange";
};

export function OverviewCard({ card, view, showChevron = false }: { card: OverviewCardData; view?: string; showChevron?: boolean }) {
  const Icon = card.icon ?? icons[card.id ?? ""] ?? IconSettings;
  const content = <>
    {showChevron && card.href && <IconChevronRight className={styles.chevron} size={18} stroke={1.8} aria-hidden="true" />}
    <span className={[stats.label, styles.title].join(" ")} data-title-color={card.iconColor}>
      <span className={stats.icon} data-icon-color={card.iconColor}><Icon size={18} stroke={1.8} aria-hidden /></span>
      {card.label}
    </span>
    <span className={[stats.valueRow, styles.metrics].join(" ")}>
      <strong data-statistic-value>{card.value}</strong>
      {card.note != null && <span className={[stats.badge, stats[card.tone ?? (card.active ? "info" : "neutral")]].join(" ")}>{card.note}</span>}
    </span>
    {card.description && <span className={[stats.description, styles.description].join(" ")}>{card.description}</span>}
  </>;
  const props = { "data-overview-card": true, "data-chevron": showChevron || undefined, className: styles.card, title: card.title ?? view };
  return card.href ? <Link href={card.href} prefetch={false} {...props}>{content}</Link> : <div {...props}>{content}</div>;
}

export function OverviewCards({ cards, view, showChevron = false }: { cards: OverviewCardData[]; view?: string; showChevron?: boolean }) {
  return <div className={styles.container}>
    <div className={styles.grid} data-count={cards.length}>
      {cards.map((card, index) => <OverviewCard key={(card.id ?? "") + ":" + card.label + ":" + index} card={card} view={view} showChevron={showChevron} />)}
    </div>
  </div>;
}
