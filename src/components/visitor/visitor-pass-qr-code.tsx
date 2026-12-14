"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { useTranslation } from "@/hooks/useTranslation";
import type { VisitorDoorQr } from "@/lib/visitor-door-qr";

type VisitorPassQrCodeProps = {
  code: string;
  size: number;
  label: string;
  doorQr?: VisitorDoorQr;
};

export function VisitorPassQrCode({ code, size, label, doorQr }: VisitorPassQrCodeProps) {
  const { lang } = useTranslation();
  if (doorQr?.status === "ready") {
    // The reader needs the native image issued by HikCentral.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={doorQr.path} width={size} height={size} alt={label} style={{ objectFit: "contain" }} />;
  }
  if (doorQr) {
    return <p role="status">{doorQr.status === "pending"
      ? (lang === "mm" ? "ဝင်ပေါက် QR ပြင်ဆင်နေပါသည်။" : "Preparing the gate QR…")
      : (lang === "mm" ? "ဝင်ပေါက် QR အသုံးမပြုနိုင်ပါ။" : "Gate QR is unavailable.")}</p>;
  }
  return <QRCodeSVG value={code} size={size} level="L" boostLevel marginSize={0}
    bgColor="#ffffff" fgColor="#1a1c1c" role="img" aria-label={label} />;
}

export async function downloadVisitorPassQr(element: HTMLDivElement | null, code: string | undefined, doorQr?: VisitorDoorQr) {
  let blob: Blob;
  let extension: string;
  if (doorQr?.status === "ready") {
    const response = await fetch(doorQr.path, { cache: "no-store" });
    if (!response.ok) throw new Error("Gate QR unavailable");
    blob = await response.blob();
    extension = blob.type === "image/jpeg" ? "jpg" : "png";
  } else {
    const svg = element?.querySelector("svg");
    if (!svg) throw new Error("Pass QR unavailable");
    blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" });
    extension = "svg";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(code ?? "visitor-pass").replace(/[^a-z0-9_-]/gi, "-")}.${extension}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
