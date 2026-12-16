"use client";

import { useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { FurnishedFrame } from "./penthouse-preview";
import type { ApartmentSample, ResidencePlan } from "./residence-plan";
import styles from "./residence-preview.module.css";

type Lang = "en" | "mm";
const labels = {
  en: {
    sample: "3D sample", drawing: "2D plan", photos: "Room photos", loading: "Loading apartment…",
    loadingPlan: "Loading architectural drawing…", planError: "Could not load the drawing. Reopen the 2D plan to retry.",
    floor: "Floor", unit: "Unit", previous: "Previous image", next: "Next image",
  },
  mm: {
    sample: "3D နမူနာ", drawing: "2D ပုံစံ", photos: "အခန်းပုံများ", loading: "အခန်းပုံစံ ဖွင့်နေသည်…",
    loadingPlan: "ဗိသုကာပုံ ဖွင့်နေသည်…", planError: "ပုံဖွင့်၍ မရပါ။ 2D ပုံစံကို ပြန်ဖွင့်ကြည့်ပါ။",
    floor: "အထပ်", unit: "အခန်း", previous: "ရှေ့ပုံ", next: "နောက်ပုံ",
  },
};

const shared = {
  isometric_cutaway: "Whole apartment", living_dining: "Living & dining", kitchen_laundry: "Kitchen & laundry",
  master_bedroom: "Master bedroom", master_bathroom: "Master bathroom",
};
const boards = { spatial_zoning_plan: "Spatial zoning", living_dining_palette: "Materials & colours" };
const photos = {
  "07": Object.entries({
    ...shared, common_bedroom: "Second bedroom", common_bathroom: "Common bathroom",
    guest_powder_room: "Guest powder room", ...boards,
  }),
  "11": Object.entries({
    ...shared, bedroom_1: "Bedroom 1", bedroom_1_bathroom: "Bedroom 1 bathroom",
    bedroom_2: "Bedroom 2", bedroom_2_bathroom: "Bedroom 2 bathroom",
    staff_room: "Staff room", staff_bathroom: "Staff bathroom", ...boards,
  }),
};

function Drawing({ plan, lang }: { plan: ResidencePlan; lang: Lang }) {
  const [wholeFloor, setWholeFloor] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [x, y, width, height] = plan.bounds;
  const t = labels[lang];
  // Pages 9–11 are rendered at 3.5 pixels per drawing unit, starting at (220, 90).
  const floor = "220 90 1230 910";
  const focus = [x - 10, y - 10, width + 20, height + 20].join(" ");
  return (
    <div className={styles.media}>
      <svg viewBox={wholeFloor ? floor : focus} role="img" aria-label={`${plan.code} · ${t.floor} ${plan.level}`}>
        <image x={220} y={90} width={1230} height={910} href={`/floor-plans/floor-${plan.sheet}.png`}
          onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
        <path fill="white" fillOpacity={wholeFloor ? 0.15 : 0.73} fillRule="evenodd"
          d={`M220 90h1230v910H220z M${x} ${y}h${width}v${height}h-${width}z`} />
        <rect x={x} y={y} width={width} height={height} rx={2} fill="none" stroke="var(--plan-outline, #007e7c)" strokeWidth={2}
          vectorEffect="non-scaling-stroke" />
      </svg>
      {status !== "ready" && (
        <span className={styles.notice} role="status">{status === "loading" ? t.loadingPlan : t.planError}</span>
      )}
      <div className={styles.controls}>
        <button type="button" aria-pressed={!wholeFloor} onClick={() => setWholeFloor(false)}>{t.unit} · {plan.code}</button>
        <button type="button" aria-pressed={wholeFloor} onClick={() => setWholeFloor(true)}>{t.floor} {plan.level} · {plan.tower}</button>
      </div>
    </div>
  );
}

function Gallery({ sample, lang }: { sample: ApartmentSample; lang: Lang }) {
  const [index, setIndex] = useState(0);
  const items = photos[sample];
  const [file, title] = items[index];
  const t = labels[lang];
  const step = (offset: number) => setIndex((i) => (i + offset + items.length) % items.length);
  return (
    <div className={styles.media}>
      <div className={styles.picture} role="img" aria-label={title}
        style={{ backgroundImage: `url(/floor-plans/Unit${sample}/${file}.webp)` }} />
      <div className={styles.controls}>
        <button type="button" aria-label={t.previous} onClick={() => step(-1)}><IconChevronLeft size={17} /></button>
        <select aria-label={t.photos} value={index} onChange={(e) => setIndex(Number(e.target.value))}>
          {items.map(([key, name], i) => <option key={key} value={i}>{i + 1} · {name}</option>)}
        </select>
        <button type="button" aria-label={t.next} onClick={() => step(1)}><IconChevronRight size={17} /></button>
      </div>
    </div>
  );
}

export function ResidencePreview({ sample, plan, lang, dashboard }: { dashboard?: boolean; sample: ApartmentSample; plan?: ResidencePlan; lang: Lang }) {
  const [tab, setTab] = useState<"sample" | "drawing" | "photos">("sample");
  const t = labels[lang];
  return (
    <div className={styles.presentation} data-dashboard={dashboard}>
      <div className={styles.tabs} role="group" aria-label={`Unit ${sample}`}>
        <button type="button" aria-pressed={tab === "sample"} onClick={() => setTab("sample")}>{t.sample} · {sample}</button>
        {plan && <button type="button" aria-pressed={tab === "drawing"} onClick={() => setTab("drawing")}>{t.drawing}</button>}
        <button type="button" aria-pressed={tab === "photos"} onClick={() => setTab("photos")}>{t.photos}</button>
      </div>
      {/* Keep the selected room and camera when checking the architectural drawing. */}
      <div hidden={tab !== "sample"} className={styles.scene}>
        <FurnishedFrame dashboard={dashboard} asset={`/floor-plans/Unit${sample}`} start="Overview" title={`${t.sample} · Unit ${sample}`} loading={t.loading} />
      </div>
      {tab === "drawing" && plan && <Drawing plan={plan} lang={lang} />}
      {tab === "photos" && <Gallery sample={sample} lang={lang} />}
    </div>
  );
}
