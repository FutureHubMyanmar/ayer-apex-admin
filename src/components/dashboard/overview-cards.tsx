import Link from "next/link";
import type { ReactNode } from "react";
import {
  IconWifi, IconDeviceTv,
  IconRouter, IconCalendar, IconMessage, IconSpeakerphone, IconBell, IconBroadcast, IconTruck, IconQrcode, IconUserCheck,
  IconArrowBackUp, IconBolt, IconChartBar, IconClock, IconTools,
  IconHistory, IconKey, IconArrowRight, IconBriefcase, IconBuilding, IconClipboardList, IconCreditCard,
  IconArrowsExchange, IconUser, IconBuildingEstate, IconDoor, IconFileText, IconFolder, IconReceipt, IconSettings, IconStack, IconUsers, IconWallet,
} from "@tabler/icons-react";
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

type Card = {
  id: string;
  href: string;
  label: string;
  value: string;
  note?: ReactNode;
  icon?: typeof IconSettings;
  active: boolean;
  description?: string;
  tone?: "warning" | "info" | "rose";
};

export function OverviewCards({ cards, view }: { cards: Card[]; view: string }) {
  return <div className={styles.container}>
    <div className={styles.grid} data-count={cards.length}>
      {cards.map(card => {
        const Icon = card.icon ?? icons[card.id] ?? IconSettings;
        return <Link key={card.id} href={card.href} className={styles.card} title={view}>
          <span className={styles.title}>
            <span className={styles.icon}><Icon size={18} stroke={1.8} aria-hidden /></span>
            {card.label}
            <IconArrowRight className={styles.arrow} size={16} aria-hidden />
          </span>
          <span className={styles.metrics}>
            <strong>{card.value}</strong>
            {card.note != null && <span className={card.tone ? styles[card.tone] : card.active ? styles.active : styles.note}>{card.note}</span>}
          </span>
          {card.description && <span className={styles.description}>{card.description}</span>}
        </Link>;
      })}
    </div>
  </div>;
}
