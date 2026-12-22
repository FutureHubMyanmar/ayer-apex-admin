import { appDayjs } from "@/lib/date-time";

export function extendedReportingPeriods(today: string, mm: boolean) {
  const date = appDayjs(today);
  return [
    {
      value: "three",
      label: mm ? "နောက်ဆုံး ၃ လ" : "Last Three Months",
      start: date.startOf("month").subtract(2, "month").format("YYYY-MM-DD"),
      end: today,
    },
    {
      value: "year",
      label: mm ? "ယခုနှစ်" : "This Year",
      start: date.startOf("year").format("YYYY-MM-DD"),
      end: today,
    },
  ];
}
