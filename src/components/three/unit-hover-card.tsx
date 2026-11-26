"use client";

import React, { useCallback, useMemo, useRef, type ComponentProps, type ReactNode } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { useTranslation } from "@/hooks/useTranslation";
import { useStatusColors } from "./status-colors";
import type { SceneUnit } from "./types";

const translations = {
  en: {
    location: "Building / Floor", type: "Unit type", area: "Area", rooms: "Rooms",
    bedrooms: "bedrooms", bathrooms: "bathrooms", monthlyFee: "Monthly fee",
    residents: "Owners / Residents", empty: "No active residents", notSet: "Not specified",
    unpaid: "Unpaid bills", totalDue: "Total due", overdue: "Overdue",
    maintenance: "Open maintenance", complaints: "Open complaints", tours: "360° tours",
    serviceApartment: "Service Apartment", office: "Office", details: "Click the unit for full details",
    statuses: { Occupied: "Occupied", Available: "Available", Maintenance: "Maintenance", Reserved: "Reserved" },
  },
  mm: {
    location: "အဆောက်အအုံ / အထပ်", type: "အခန်းအမျိုးအစား", area: "အကျယ်အဝန်း", rooms: "အခန်းဖွဲ့စည်းပုံ",
    bedrooms: "အိပ်ခန်း", bathrooms: "ရေချိုးခန်း", monthlyFee: "လစဉ်ကြေး",
    residents: "ပိုင်ရှင် / နေထိုင်သူများ", empty: "လက်ရှိနေထိုင်သူ မရှိပါ", notSet: "မသတ်မှတ်ရသေးပါ",
    unpaid: "မပေးရသေးသည့် ဘေလ်", totalDue: "စုစုပေါင်း ကျန်ငွေ", overdue: "ရက်ကျော်နေသည်",
    maintenance: "ပြင်ဆင်ရန် ကျန်ရှိမှု", complaints: "မဖြေရှင်းရသေးသည့် တိုင်ကြားမှု", tours: "360° မြင်ကွင်း",
    serviceApartment: "ဝန်ဆောင်မှုပါ တိုက်ခန်း", office: "ရုံးခန်း", details: "အသေးစိတ်ကြည့်ရန် အခန်းကို နှိပ်ပါ",
    statuses: { Occupied: "နေထိုင်လျက်ရှိ", Available: "အခန်းလွတ်", Maintenance: "ပြင်ဆင်နေဆဲ", Reserved: "ကြိုတင်မှာယူထား" },
  },
};

/** Shared by blocks, apartment templates, zones and named meshes in uploaded models. */
export function UnitHoverLabel({ unit, position, zIndexRange }: {
  unit: SceneUnit;
  position: [number, number, number];
  zIndexRange: [number, number];
}) {
  // Html creates its own React root, so resolve context-dependent values here.
  const { lang } = useTranslation();
  const { color } = useStatusColors();
  const card = useRef<HTMLDivElement>(null);
  const projected = useMemo(() => new Vector3(), []);
  const width = useThree((state) => state.size.width);
  const calculatePosition = useCallback<NonNullable<ComponentProps<typeof Html>["calculatePosition"]>>((object, camera, size) => {
    projected.setFromMatrixPosition(object.matrixWorld).project(camera);
    const halfWidth = (card.current?.offsetWidth ?? 300) / 2;
    const halfHeight = (card.current?.offsetHeight ?? 360) / 2;
    // Keep the information readable when hovering units at the canvas edges.
    return [
      Math.max(halfWidth + 8, Math.min((projected.x + 1) * size.width / 2, size.width - halfWidth - 8)),
      Math.max(halfHeight + 8, Math.min((1 - projected.y) * size.height / 2, size.height - halfHeight - 8)),
    ];
  }, [projected]);

  return (
    <Html position={position} center zIndexRange={zIndexRange} calculatePosition={calculatePosition} style={{ pointerEvents: "none" }}>
      <div ref={card} style={{ width: Math.min(310, Math.max(0, width - 24)) }}>
        <UnitHoverCard unit={unit} lang={lang} statusColor={color(unit.status)} />
      </div>
    </Html>
  );
}

/** Rendered inside Html's independent root; receives all provider values as props. */
export function UnitHoverCard({ unit, lang, statusColor, pinned = false }: {
  unit: SceneUnit;
  lang: keyof typeof translations;
  statusColor: string;
  pinned?: boolean;
}) {
  const t = translations[lang];
  const usage = [unit.isServiceApartment && t.serviceApartment, unit.isOffice && t.office].filter(Boolean).join(" · ");

  return (
    <div role={pinned ? "group" : "tooltip"} aria-label={unit.unitNumber} style={{ background: "#fff", color: "#1f2937", borderRadius: 10, fontSize: 12, lineHeight: 1.5, boxShadow: "0 6px 24px rgba(0,0,0,.22)", overflow: "hidden", overflowWrap: "anywhere", whiteSpace: "normal" }}>
      <div style={{ background: "#014F86", color: "white", padding: "8px 12px", display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <strong style={{ fontSize: 16 }}>{unit.unitNumber}</strong>
        <span style={{ borderRadius: 5, background: statusColor, padding: "2px 6px", fontSize: 11 }}>
          {t.statuses[unit.status as keyof typeof t.statuses] ?? unit.status}
        </span>
      </div>
      <div style={{ padding: "8px 12px" }}>
        <dl style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: "4px 10px", margin: 0 }}>
          <Info label={t.location}>{[unit.buildingName, unit.floorName].filter(Boolean).join(" / ") || t.notSet}</Info>
          <Info label={t.type}>{unit.type}{usage && <div style={{ color: "#087f8c", fontSize: 11 }}>{usage}</div>}</Info>
          <Info label={t.area}>{unit.size == null ? t.notSet : `${unit.size.toLocaleString()} sqft`}</Info>
          <Info label={t.rooms}>{unit.bedrooms} {t.bedrooms} · {unit.bathrooms} {t.bathrooms}</Info>
          <Info label={t.monthlyFee}>{unit.monthlyFee ?? t.notSet}</Info>
        </dl>
        <div style={{ borderTop: "1px solid #e9ecef", marginTop: 8, paddingTop: 6 }}>
          <div style={{ color: "#64748b", marginBottom: 3 }}>{t.residents} ({unit.residents.length})</div>
          {unit.residents.length ? unit.residents.map((resident) => (
            <div key={resident.id} style={{ marginBottom: 3 }}>
              <strong>{resident.name}</strong> <span style={{ color: "#64748b" }}>({resident.type})</span>
              {resident.phone && resident.phone !== "-" && <span style={{ marginLeft: 6 }}>{resident.phone}</span>}
            </div>
          )) : <div>{t.empty}</div>}
        </div>
        <dl style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: "3px 10px", margin: "6px 0 0", borderTop: "1px solid #e9ecef", paddingTop: 6 }}>
          <Info label={t.unpaid}>{unit.flags.unpaid}{unit.flags.overdue && <span style={{ color: "#c92a2a", marginLeft: 6 }}>{t.overdue}</span>}</Info>
          <Info label={t.totalDue}>{unit.totalDue}</Info>
          <Info label={t.maintenance}>{unit.flags.maintenance}</Info>
          <Info label={t.complaints}>{unit.flags.complaints}</Info>
          <Info label={t.tours}>{unit.panoramas.length}</Info>
        </dl>
      </div>
      {!pinned && <div style={{ background: "#f1f5f9", padding: "5px 12px", color: "#64748b", fontSize: 11 }}>{t.details}</div>}
    </div>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return <><dt style={{ color: "#64748b" }}>{label}</dt><dd style={{ margin: 0, fontWeight: 500 }}>{children}</dd></>;
}
