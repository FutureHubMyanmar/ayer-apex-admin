import type { ReactNode } from "react";
import styles from "./section-card.module.css";

type SectionCardProps = {
  title: ReactNode;
  headingId?: string;
  ariaLabel?: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  compactOnMobile?: boolean;
  variant?: "default" | "detail";
  iconTone?: "pink" | "blue" | "gray";
};

export function SectionCard({ title, headingId, ariaLabel, description, icon, actions, children, bodyClassName, compactOnMobile = false, variant = "default", iconTone }: SectionCardProps) {
  return <section data-section-card="" className={[styles.card, compactOnMobile ? styles.compact : "", variant === "detail" ? styles.detail : ""].filter(Boolean).join(" ")}
    aria-labelledby={headingId} aria-label={headingId ? undefined : ariaLabel}>
    {(title != null || actions || icon || description) && (
      <div className={styles.header}>
        <div className={styles.heading}>
          {icon && <span className={styles.icon} data-tone={iconTone} aria-hidden="true">{icon}</span>}
          <div><h2 id={headingId} className="dashboard-heading">{title}</h2>{description && <p className={styles.description}>{description}</p>}</div>
        </div>
        {actions}
      </div>
    )}
    <div className={[styles.body, bodyClassName].filter(Boolean).join(" ")}>{children}</div>
  </section>;
}
