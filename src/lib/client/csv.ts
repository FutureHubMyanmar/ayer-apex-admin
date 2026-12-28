import { exportBrand, exportFilename } from "./export-brand";

/** Downloads rows as a CSV file, skipping internal fields. */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).filter((k) => k !== "id" && k !== "_raw");
  const cell = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (typeof v === "string" && /^\s*[=+@-]/.test(s)) return `"'` + s.replace(/"/g, '""') + '"';
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const title = filename.replace(/\.csv$/i, "").replace(/-(?=[a-z])/gi, " ").replace(/\b[a-z]/g, c => c.toUpperCase());
  const csv = [cell(exportBrand + " - " + title), keys.map(cell).join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\r\n");
  // BOM so Excel opens Myanmar text correctly
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFilename(filename);
  a.click();
  URL.revokeObjectURL(url);
}
