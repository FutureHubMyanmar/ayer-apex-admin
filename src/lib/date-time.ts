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

// Reuse the time-zone rules across list rows. Keep parsing, calendar arithmetic
// and uncommon formats on the original Day.js path.
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "longOffset",
});
const isoPattern = "YYYY-MM-DDTHH:mm:ss.SSSZ";
const listPatterns = new Set([isoPattern, "YYYY-MM-DD", "YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD hh:mm A", "hh:mm A", "HH:mm"]);

export function appISOString(value: Date) {
  return formatAppTime(value, isoPattern);
}

/** Format an instant in Myanmar time, independently of the server's timezone. */
export function formatAppTime(value: Date, format: string) {
  if (!listPatterns.has(format) || !(value instanceof Date) || !(value.getTime() >= 0)) {
    return appDayjs(value).format(format);
  }
  const parts: Record<string, string> = {};
  for (const part of clock.formatToParts(value)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const time = `${parts.hour}:${parts.minute}`;
  if (format === "YYYY-MM-DD") return date;
  if (format === "HH:mm") return time;
  if (format === "YYYY-MM-DD HH:mm:ss") return `${date} ${time}:${parts.second}`;
  if (format === isoPattern) {
    const ms = String(value.getUTCMilliseconds()).padStart(3, "0");
    return `${date}T${time}:${parts.second}.${ms}${parts.timeZoneName.slice(3)}`;
  }
  const hour = Number(parts.hour);
  const shortTime = `${String(hour % 12 || 12).padStart(2, "0")}:${parts.minute} ${hour < 12 ? "AM" : "PM"}`;
  return format === "hh:mm A" ? shortTime : `${date} ${shortTime}`;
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
