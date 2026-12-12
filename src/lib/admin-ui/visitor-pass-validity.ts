import { appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";

/** Preset offsets are inclusive: today, three days, or seven days. */
export const validityPresetOffsets = [0, 2, 6] as const;

export function validityPresetEnd(from: Date, days: number): Date {
  return toPickerDate(appDayjs(fromPickerDate(from)).add(days, "day").toDate());
}

export function selectedValidityPreset(from: Date | null, to: Date | null): number | undefined {
  if (!from || !to || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return undefined;
  const end = appDayjs(fromPickerDate(to)).format("YYYY-MM-DD");
  return validityPresetOffsets.find((days) =>
    appDayjs(fromPickerDate(from)).add(days, "day").format("YYYY-MM-DD") === end
  );
}
