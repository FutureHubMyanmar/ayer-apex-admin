import Link from "next/link";
import {
  IconHistory, IconKey, IconArrowRight, IconBriefcase, IconBuilding, IconClipboardList, IconCreditCard,
  IconFileText, IconFolder, IconReceipt, IconSettings, IconUsers, IconWallet,
} from "@tabler/icons-react";
import styles from "./overview-cards.module.css";

const icons: Record<string, typeof IconSettings> = {
  users: IconUsers,
  roles: IconKey,
  "access-logs": IconHistory,
  payments: IconCreditCard,
  units: IconBuilding,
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
  note: string;
  active: boolean;
  description: string;
};

export function OverviewCards({ cards, view }: { cards: Card[]; view: string }) {
  return <div className={styles.container}>
    <div className={styles.grid} data-count={cards.length}>
      {cards.map(card => {
        const Icon = icons[card.id] ?? IconSettings;
        return <Link key={card.id} href={card.href} className={styles.card} title={view}>
          <span className={styles.title}>
            <span className={styles.icon}><Icon size={18} stroke={1.8} aria-hidden /></span>
            {card.label}
            <IconArrowRight className={styles.arrow} size={16} aria-hidden />
          </span>
          <span className={styles.metrics}>
            <strong>{card.value}</strong>
            <span className={card.active ? styles.active : styles.note}>{card.note}</span>
          </span>
          <span className={styles.description}>{card.description}</span>
        </Link>;
      })}
    </div>
  </div>;
}
