import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export const APP_TIME_ZONE = "Asia/Yangon";

/** Interpret wall-clock inputs in Myanmar; keep explicit-offset inputs as instants. */
export function appDayjs(value?: dayjs.ConfigType) {
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    return dayjs.tz(value, APP_TIME_ZONE);
  }
  return dayjs(value).tz(APP_TIME_ZONE);
}

export function appISOString(value: Date) {
  return appDayjs(value).format("YYYY-MM-DDTHH:mm:ss.SSSZ");
}

/** Format an instant in Myanmar time, independently of the server's timezone. */
export function formatAppTime(value: Date, format: string) {
  return appDayjs(value).format(format);
}

/** Mantine v7 pickers use browser-local Dates to represent the selected wall time. */
export function toPickerDate(value: Date | string) {
  const wall = appDayjs(value);
  return new Date(wall.year(), wall.month(), wall.date(), wall.hour(), wall.minute(), wall.second(), wall.millisecond());
}

export function fromPickerDate(value: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  return appDayjs(`${date}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}.${String(value.getMilliseconds()).padStart(3, "0")}`).toDate();
}
