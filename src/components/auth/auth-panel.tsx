import type { ReactNode } from "react";
import { BrandImage, BrandName } from "@/components/branding";
import styles from "./login.module.css";

export function AuthPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="auth-heading">
        <div className={styles.brand}>
          <BrandImage fallback="/ayar-apex-login/ayer-apex-emblem.png" alt="" width={1536} height={1024}
            priority unoptimized />
          <span><BrandName /></span>
        </div>
        <h1 id="auth-heading" className={styles.heading}>{title}</h1>
        {children}
      </section>
    </main>
  );
}
