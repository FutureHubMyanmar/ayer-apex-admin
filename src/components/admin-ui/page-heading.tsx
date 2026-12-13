import type { ReactNode } from "react";
import styles from "./page-heading.module.css";

export function PageHeading({ breadcrumb, title, subtitle, action, titleId }: {
  breadcrumb: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  action?: ReactNode;
  titleId?: string;
}) {
  return <div className={styles.hero}>
    {breadcrumb}
    <div className={styles.heading}>
      <div><h1 id={titleId}>{title}</h1><p>{subtitle}</p></div>
      {action}
    </div>
  </div>;
}
