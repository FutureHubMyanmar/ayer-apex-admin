import { BrandImage } from "@/components/branding";
import styles from "./loading.module.css";

export default function RootLoading() {
  return (
    <main className={styles.screen} role="status" aria-label="Loading application">
      <div className={styles.content}>
        <BrandImage
          alt="Ayer Apex"
          width={200}
          height={134}
          priority
          className={styles.logo}
        />
        <div className={styles.progress} aria-hidden="true">
          <span />
        </div>
        <span className={styles.srOnly}>Loading application</span>
      </div>
    </main>
  );
}
