"use client";

import { useState } from "react";
import { penthouseAsset } from "./penthouse-plan";
import styles from "./penthouse-preview.module.css";

type Props = {
  lang: "en" | "mm";
  dashboard?: boolean;
};

const labels = {
  en: { title: "Duplex penthouse · Levels 24 & 25", loading: "Loading penthouse…" },
  mm: { title: "နှစ်ထပ် ပင့်ဟောက်စ် · အထပ် ၂၄ နှင့် ၂၅", loading: "ပင့်ဟောက်စ် ဖွင့်နေသည်…" },
};

export function PenthousePreview({ lang, dashboard }: Props) {
  const t = labels[lang];
  return <FurnishedFrame dashboard={dashboard} asset={penthouseAsset} title={t.title} loading={t.loading} start="Lower" />;
}

export function FurnishedFrame({ asset, title, loading, start, dashboard }: {
  dashboard?: boolean; asset: string; title: string; loading: string; start: "Lower" | "Overview";
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={styles.viewer}>
      <iframe title={title} src={`${asset}.html${dashboard ? "?theme=dashboard" : ""}#${start}`}
        loading="lazy" sandbox="allow-scripts" onLoad={() => setLoaded(true)} />
      {!loaded && (
        <div className={styles.poster} style={{ backgroundImage: `url(${asset}.jpg)` }}>
          <span role="status">{loading}</span>
        </div>
      )}
    </div>
  );
}
