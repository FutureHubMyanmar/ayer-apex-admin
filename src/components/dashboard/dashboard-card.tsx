import type { ReactNode } from "react";
import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import styles from "./dashboard-card.module.css";

export function DashboardCardHeader({ title, href, linkLabel = "View details", action, headingLevel = 2, className, live }: {
  title: string;
  href?: string;
  linkLabel?: string;
  action?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
  live?: "polite" | "assertive" | "off";
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return <div className={[styles.header, className].filter(Boolean).join(" ")} aria-live={live}>
    <Heading className="dashboard-heading">{title}</Heading>
    {(action || href) && <div className={styles.actions}>
      {action}
      {href && <Link href={href} prefetch={false} className={styles.link} data-panel-action aria-label={`${linkLabel} · ${title}`}>
        {linkLabel}<IconChevronRight size={14} aria-hidden />
      </Link>}
    </div>}
  </div>;
}

export function DashboardCard({ title, href, linkLabel, action, children, className, headerClassName, headingLevel, showHeader = true, compact = false, as = "section", id, tabIndex, headerLive }: {
  title: string;
  href?: string;
  linkLabel?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  headerClassName?: string;
  headingLevel?: 2 | 3;
  showHeader?: boolean;
  compact?: boolean;
  as?: "section" | "aside";
  id?: string;
  tabIndex?: number;
  headerLive?: "polite" | "assertive" | "off";
}) {
  const Element = as;
  return <Element data-dashboard-panel id={id} tabIndex={tabIndex} className={[styles.card, className].filter(Boolean).join(" ")} aria-label={!showHeader ? title : undefined} data-compact={compact || undefined}>
    {showHeader && <DashboardCardHeader title={title} href={href} linkLabel={linkLabel} action={action} className={headerClassName} headingLevel={headingLevel} live={headerLive} />}
    {children}
  </Element>;
}
