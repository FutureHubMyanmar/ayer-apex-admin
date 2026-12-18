"use client";

import { DatePickerInput } from "@mantine/dates";
import { IconCalendar } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useCallback, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";

export function useListDateRange(setPage?: (page: number) => void) {
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const startDate = start ? dayjs(start).format("YYYY-MM-DD") : "";
  const endDate = end ? dayjs(end).format("YYYY-MM-DD") : "";

  // Resource dates and _raw timestamps are serialized in Myanmar local time.
  const matches = useCallback((value: unknown) => {
    if (!startDate && !endDate) return true;
    const date = typeof value === "string" ? value.slice(0, 10) : "";
    return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      (!startDate || date >= startDate) && (!endDate || date <= endDate);
  }, [startDate, endDate]);

  return {
    start, end, startDate, endDate, matches,
    active: Boolean(startDate || endDate),
    changeStart(value: Date | null) { setStart(value); setPage?.(1); },
    changeEnd(value: Date | null) { setEnd(value); setPage?.(1); },
    reset() { setStart(null); setEnd(null); setPage?.(1); },
  };
}

export function ListDateFields({ range, classNames }: {
  range: ReturnType<typeof useListDateRange>;
  classNames?: { label: string; input: string; placeholder?: string };
}) {
  const { lang } = useTranslation();
  const props = {
    valueFormat: "YYYY-MM-DD", placeholder: "yyyy-mm-dd", radius: "md", clearable: true,
    leftSection: <IconCalendar size={16} aria-hidden="true" />,
    classNames,
    styles: {
      placeholder: { fontSize: "inherit" },
      label: classNames ? undefined : { fontSize: "var(--mantine-font-size-xs)", fontWeight: 700, marginBottom: 5 },
    },
  };
  return <>
    <DatePickerInput {...props} label={lang === "mm" ? "စတင်ရက်" : "From Date"}
      value={range.start} maxDate={range.end ?? undefined} onChange={range.changeStart} />
    <DatePickerInput {...props} label={lang === "mm" ? "ပြီးဆုံးရက်" : "To Date"}
      value={range.end} minDate={range.start ?? undefined} onChange={range.changeEnd} />
  </>;
}
