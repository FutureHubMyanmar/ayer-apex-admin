import type { ReactNode } from "react";
import styles from "./detail-typography.module.css";

export function DetailTypography({ children }: { children: ReactNode }) {
  return <div className={styles.detail}>{children}</div>;
}
