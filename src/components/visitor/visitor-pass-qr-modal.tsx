"use client";

import { useRef } from "react";
import { Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCopy, IconDownload, IconQrcode, IconRefresh } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { VisitorPassQrCode } from "@/components/visitor/visitor-pass-qr-code";
import { useTranslation } from "@/hooks/useTranslation";
import { detailText, visitorPassOptionalDetails } from "@/lib/admin-ui/visitor-pass-detail";
import type { ResourceRow } from "@/lib/client/use-resource";
import styles from "./visitor-pass-qr-modal.module.css";

export type VisitorPassQrModalProps = {
  opened: boolean;
  onClose: () => void;
  pass: ResourceRow | null;
  onReactivate?: () => void;
  reactivating?: boolean;
};

const labels = {
  en: {
    title: "Visitor QR Code", subtitle: "Scan this QR code at the entrance for verification.", close: "Close modal",
    passType: "Pass Type", hostUnit: "Host Unit", copy: "Copy ID", download: "Download", reactivate: "Reactivate",
    copied: "Copied to clipboard.", copyFailed: "Could not copy to clipboard.", downloadFailed: "Could not download the QR code.",
    present: "Present this QR code at the entrance for verification.",
    presentAt: (zones: string) => "Present this pass at " + zones + ".",
    expiredNotice: "Reactivate pass to restore expired gate access.",
    status: { Active: "Active", Expired: "Expired", Revoked: "Revoked", Pending: "Pending", "Checked In": "Checked In", "Checked Out": "Checked Out" },
  },
  mm: {
    title: "ဧည့်သည် QR ကုဒ်", subtitle: "ဝင်ပေါက်တွင် စစ်ဆေးရန် ဤ QR ကုဒ်ကို အသုံးပြုပါ။", close: "ပိတ်ရန်",
    passType: "ကတ်အမျိုးအစား", hostUnit: "အိမ်ရှင်အခန်း", copy: "ID ကူးရန်", download: "ဒေါင်းလုဒ်", reactivate: "ပြန်ဖွင့်ရန်",
    copied: "ကူးယူပြီးပါပြီ။", copyFailed: "ကူးယူ၍မရပါ။", downloadFailed: "QR ကုဒ်ကို သိမ်း၍မရပါ။",
    present: "ဝင်ပေါက်တွင် စစ်ဆေးရန် ဤ QR ကုဒ်ကို ပြသပါ။",
    presentAt: (zones: string) => zones + " တွင် ဤဝင်ခွင့်ကို ပြသပါ။",
    expiredNotice: "သက်တမ်းကုန်နေသော ဝင်ခွင့်ကို ပြန်ဖွင့်ပါ။",
    status: { Active: "အသုံးပြုဆဲ", Expired: "သက်တမ်းကုန်", Revoked: "ရုပ်သိမ်းပြီး", Pending: "စောင့်ဆိုင်းဆဲ", "Checked In": "ဝင်ရောက်ပြီး", "Checked Out": "ပြန်ထွက်ပြီး" },
  },
};

/** QR view for a serialized visitor pass; the parent owns status changes. */
export function VisitorPassQrModal({ opened, onClose, pass, onReactivate, reactivating = false }: VisitorPassQrModalProps) {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const qrRef = useRef<HTMLDivElement>(null);
  const code = detailText(pass?.code);
  const name = detailText(pass?.visitor);
  const type = detailText(pass?.type);
  const hostUnit = detailText(pass?.hostUnit);
  const status = detailText(pass?.status);
  const zones = pass ? visitorPassOptionalDetails(pass).authorizedZones : [];
  const statusLabel = status && ((t.status as Record<string, string>)[status] ?? status);
  const statusTone = status === "Active" || status === "Checked In" ? styles.success
    : status === "Expired" ? styles.error : status === "Pending" ? styles.warning : styles.neutral;
  const canReactivate = !!onReactivate && (status === "Expired" || status === "Revoked");

  const copyId = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      notifications.show({ color: "green", message: t.copied });
    } catch {
      notifications.show({ color: "red", message: t.copyFailed });
    }
  };
  const downloadQr = () => {
    try {
      const svg = qrRef.current?.querySelector("svg");
      if (!svg) throw new Error("QR code unavailable");
      const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = (code ?? "visitor-pass").replace(/[^a-z0-9_-]/gi, "-") + ".svg";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      notifications.show({ color: "red", message: t.downloadFailed });
    }
  };
  const notice = [zones.length ? t.presentAt(zones.join(", ")) : t.present, status === "Expired" ? t.expiredNotice : undefined].filter(Boolean).join(" ");

  return <AdminModal opened={opened} onClose={onClose} title={t.title} subtitle={t.subtitle} closeLabel={t.close} lang={lang === "mm" ? "my" : "en"} yOffset="12px">
    {pass && <>
      {(code || name || status) && <div className={styles.context}>
        {(code || name) && <div className={styles.identity}>{code && <span className={styles.code}>{code}</span>}{name && <span className={styles.name}>{name}</span>}</div>}
        {statusLabel && <span className={[styles.status, statusTone].join(" ")}><span className={styles.statusDot} aria-hidden="true" />{statusLabel}</span>}
      </div>}
      <div className={styles.body}>
        {code && <div className={styles.qrFrame} ref={qrRef}>
          <VisitorPassQrCode code={code} size={176} label={t.title + " " + code} />
        </div>}
        {(type || hostUnit) && <dl className={styles.metadata}>
          {type && <div><dt>{t.passType}</dt><dd>{type}</dd></div>}
          {hostUnit && <div><dt>{t.hostUnit}</dt><dd className={styles.mono}>{"Unit " + hostUnit}</dd></div>}
        </dl>}
        <div className={styles.notice}><IconQrcode size={16} aria-hidden="true" /><p>{notice}</p></div>
      </div>
      {(code || canReactivate) && <AdminModalFooter className={styles.footer}>
        {code && <div className={styles.utilities}>
          <Button type="button" variant="default" className={styles.utilityButton} leftSection={<IconCopy size={16} />} onClick={copyId}>{t.copy}</Button>
          <Button type="button" variant="default" className={styles.utilityButton} leftSection={<IconDownload size={16} />} onClick={downloadQr}>{t.download}</Button>
        </div>}
        {canReactivate && <Button type="button" className={styles.reactivateButton} leftSection={<IconRefresh size={18} />} loading={reactivating} onClick={onReactivate}>{t.reactivate}</Button>}
      </AdminModalFooter>}
    </>}
  </AdminModal>;
}
