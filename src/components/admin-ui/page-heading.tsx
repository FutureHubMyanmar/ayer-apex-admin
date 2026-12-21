import type { ReactNode } from "react";
import styles from "./page-heading.module.css";

export function PageHeading({ breadcrumb, title, subtitle, action, titleId, contentClassName, headingClassName }: {
  breadcrumb: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  action?: ReactNode;
  titleId?: string;
  contentClassName?: string;
  headingClassName?: string;
}) {
  return <div className={styles.hero}>
    {breadcrumb}
    <div className={[styles.heading, headingClassName].filter(Boolean).join(" ")}>
      <div className={contentClassName}><h1 id={titleId}>{title}</h1><p>{subtitle}</p></div>
      {action}
    </div>
  </div>;
}
