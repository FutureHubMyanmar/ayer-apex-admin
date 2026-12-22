import { formatAppTime } from "@/lib/date-time";

export const exportBrand = "Ayer Apex";
export const exportPrimaryRed = "FFB0163F";

export function exportSummary(count: number, date = new Date()) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "record" : "records"}   |   ${formatAppTime(date, "DD MMM YYYY, hh:mm A")} MMT`;
}

export function exportFilename(name: string) {
  return exportBrand + " - " + name.replace(/[\\/:*?"<>|]/g, "-");
}

// Keep the report available with its text heading if the emblem cannot be loaded.
export async function exportLogo(): Promise<string | undefined> {
  if (typeof window === "undefined") return;
  try {
    const response = await fetch("/ayar-apex-emblem.jpg");
    if (!response.ok) return;
    const image = await response.blob();
    if (image.type !== "image/jpeg") return;
    return await new Promise<string | undefined>(resolve => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : undefined);
      reader.readAsDataURL(image);
    });
  } catch {
    return;
  }
}
