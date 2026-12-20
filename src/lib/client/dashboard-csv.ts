export function exportCsv(rows: (string | number)[][], end: string, prefix = "dashboard") {
  const csv = rows.map(row => row.map(value => {
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  link.download = prefix + "-" + end + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
