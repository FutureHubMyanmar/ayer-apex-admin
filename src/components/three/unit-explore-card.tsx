"use client";

import React from "react";
import { IconArrowRight, IconX } from "@tabler/icons-react";
import type { SceneUnit } from "./types";

const labels = {
  en: { explore: "Explore 3D Floor Plan", close: "Close unit preview", beds: "beds", baths: "baths", fee: "Monthly fee" },
  mm: { explore: "3D ကြမ်းခင်းပုံ ကြည့်ရန်", close: "အခန်းကတ် ပိတ်ရန်", beds: "အိပ်ခန်း", baths: "ရေချိုးခန်း", fee: "လစဉ်ကြေး" },
};

export function UnitExploreCard({ unit, lang, statusColor, className, onExplore, onClose }: {
  unit: SceneUnit;
  lang: keyof typeof labels;
  statusColor: string;
  className?: string;
  onExplore: () => void;
  onClose: () => void;
}) {
  const text = labels[lang];
  return (
    <aside className={className} aria-label={unit.unitNumber}>
      <header>
        <span>{[unit.buildingName, unit.floorName].filter(Boolean).join(" · ")}</span>
        <button type="button" aria-label={text.close} onClick={onClose}><IconX size={16} /></button>
      </header>
      <h3>{unit.unitNumber}</h3>
      <p><i style={{ backgroundColor: statusColor }} />{unit.status} · {unit.type}</p>
      <p>{unit.bedrooms} {text.beds} · {unit.bathrooms} {text.baths}{unit.size != null && ` · ${unit.size.toLocaleString()} sqft`}</p>
      <dl><dt>{text.fee}</dt><dd>{unit.monthlyFee}</dd></dl>
      <button type="button" onClick={onExplore}>{text.explore}<IconArrowRight size={16} aria-hidden="true" /></button>
    </aside>
  );
}
