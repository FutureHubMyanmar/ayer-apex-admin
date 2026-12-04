"use client";

import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { SectionHeading, type CondoCopy } from "./marketing-shared";
import styles from "./home.module.css";

export function PmsVideoSection({ copy }: { copy: CondoCopy }) {
  return (
    <section id="pms-preview" className={`${styles.lightSection} ${styles.pmsPreview}`} aria-labelledby="pms-preview-title">
      <div className={styles.shell}>
        <SectionHeading id="pms-preview-title" label="Sky Haven PMS" title={copy.pmsPreview.title} align="center">
          {copy.pmsPreview.description}
        </SectionHeading>
        <div className={styles.pmsPreviewLayout}>
          <div className={styles.pmsPreviewMedia} data-reveal>
            <video
              src="/videos/v1.mp4"
              aria-label={copy.pmsPreview.video}
              controls
              playsInline
              preload="metadata"
            />
          </div>
          <Link href="/pms" className={styles.button}>
            {copy.pmsShowcase}<IconArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}
