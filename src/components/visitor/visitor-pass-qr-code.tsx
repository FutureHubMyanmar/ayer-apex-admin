"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";

type VisitorPassQrCodeProps = {
  code: string;
  size: number;
  label: string;
};

/** The pass code is the lookup value shared with the resident app and gate API. */
export function VisitorPassQrCode({ code, size, label }: VisitorPassQrCodeProps) {
  return <QRCodeSVG value={code} size={size} level="L" boostLevel marginSize={0}
    bgColor="#ffffff" fgColor="#1a1c1c" role="img" aria-label={label} />;
}
