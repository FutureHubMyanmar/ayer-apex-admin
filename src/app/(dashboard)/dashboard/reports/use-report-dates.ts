import { useState } from "react";
import { downloadCsv } from "@/lib/client/csv";

type ReportRow = {
  periodStart: string;
  periodEnd: string;
  [key: string]: unknown;
};

export function useReportDates(resetPage: () => void) {
  const [dates, setDates] = useState({ from: "", to: "" });
  const { from, to } = dates;
  const invalid = Boolean(from && to && from > to);

  function matches(row: ReportRow) {
    return !invalid && (!from || row.periodEnd >= from) && (!to || row.periodStart <= to);
  }

  return {
    from,
    to,
    invalid,
    matches,
    setDates(next: typeof dates) {
      setDates(next);
      resetPage();
    },
    exportCsv(filename: string, rows: ReportRow[]) {
      const exportRows = rows.filter(matches).map((row) => {
        const values = { ...row };
        Reflect.deleteProperty(values, "periodStart");
        Reflect.deleteProperty(values, "periodEnd");
        return values;
      });
      downloadCsv(filename, exportRows);
    },
  };
}
