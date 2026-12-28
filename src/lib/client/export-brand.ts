import { publicBranding } from "@/lib/branding";
import { formatAppTime } from "@/lib/date-time";

let current = publicBranding(null);
export let exportBrand = current.companyName;
export let exportPrimaryRed = "FF" + current.primaryColor.slice(1).toUpperCase();
export let exportFont = "Calibri";

export function setExportBranding(brand: typeof current) {
  current = brand;
  exportBrand = brand.companyName;
  exportPrimaryRed = "FF" + brand.primaryColor.slice(1).toUpperCase();
  exportFont = brand.fontFamily === "Default" ? "Calibri" : brand.fontFamily;
}

export function exportSummary(count: number, date = new Date()) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "record" : "records"}   |   ${formatAppTime(date, "DD MMM YYYY, hh:mm A")} MMT`;
}

export function exportFilename(name: string) {
  return (exportBrand + " - " + name).replace(/[\\/:*?"<>|]/g, "-");
}

// Keep the report available with its text heading if the emblem cannot be loaded.
export async function exportLogo(): Promise<string | undefined> {
  if (typeof window === "undefined") return;
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = current.logoUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 200;
    const ctx = canvas.getContext("2d");
    if (!ctx || !image.naturalWidth || !image.naturalHeight) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 300, 200);
    const scale = Math.min(300 / image.naturalWidth, 200 / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    ctx.drawImage(image, (300 - w) / 2, (200 - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", .94);
  } catch {
    return;
  }
}
