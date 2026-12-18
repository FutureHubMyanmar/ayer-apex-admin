import assert from "node:assert/strict";
import { test } from "node:test";
import { d, dt, tm } from "../src/lib/server/format";
import { appDayjs, appISOString, formatAppTime, fromPickerDate, toPickerDate } from "../src/lib/date-time";
import { date } from "../src/lib/server/zod";
import { staffResources } from "../src/lib/server/resources/staff";

test("list timestamps retain the original Myanmar calendar, offset and precision", () => {
  for (const value of [
    "1943-01-01T10:20:30.400Z", "2024-02-29T17:29:59.999Z",
    "2024-02-29T17:30:00.000Z", "2026-12-31T17:30:00.007Z",
    "2026-12-31T05:30:00.009Z", "2026-12-31T09:15:27.123Z", "invalid",
  ]) {
    const date = new Date(value);
    for (const pattern of ["YYYY-MM-DDTHH:mm:ss.SSSZ", "YYYY-MM-DD", "YYYY-MM-DD HH:mm:ss",
      "YYYY-MM-DD hh:mm A", "hh:mm A", "HH:mm", "MMM YYYY"]) {
      assert.equal(formatAppTime(date, pattern), appDayjs(date).format(pattern), value + " " + pattern);
    }
  }
});

test("timestamps display in Myanmar time across UTC midnight", () => {
  const instant = new Date("2026-11-04T20:15:00.000Z");
  assert.equal(dt(instant), "2026-11-05 02:45 AM");
  assert.equal(tm(instant), "02:45 AM");
  assert.equal(instant.toISOString(), "2026-11-04T20:15:00.000Z");
});

test("date-only values and empty timestamps retain their meaning", () => {
  assert.equal(d(new Date("2026-11-05T00:00:00.000Z")), "2026-11-05");
  assert.equal(dt(null), "-");
  assert.equal(tm(undefined), "-");
});

test("booking wall times and local-day filters use Myanmar boundaries", () => {
  assert.equal(appDayjs("2026-11-05T09:00:00").toISOString(), "2026-11-05T02:30:00.000Z");
  assert.equal(appDayjs("2026-11-05").startOf("day").toISOString(), "2026-11-04T17:30:00.000Z");
  assert.equal(appDayjs("2026-11-05").endOf("day").toISOString(), "2026-11-05T17:29:59.999Z");
  assert.equal(appDayjs("2026-11-04T20:15:00Z").format("YYYY-MM-DD"), "2026-11-05");
});

test("pickers and API payloads preserve the instant regardless of the browser timezone", () => {
  const instant = new Date("2026-11-04T20:15:00.000Z");
  const picker = toPickerDate(instant);
  assert.equal(picker.getDate(), 5);
  assert.equal(picker.getHours(), 2);
  assert.equal(picker.getMinutes(), 45);
  assert.equal(fromPickerDate(picker).getTime(), instant.getTime());
  assert.equal(appISOString(instant), "2026-11-05T02:45:00.000+06:30");
});

test("server inputs interpret dates and unqualified times in Myanmar", () => {
  assert.equal(date.parse("2026-11-05T09:00:00").toISOString(), "2026-11-05T02:30:00.000Z");
  assert.equal(d(date.parse("2026-11-05")), "2026-11-05");
  assert.equal(date.safeParse("invalid").success, false);
});

test("access-log serializer displays Myanmar time", () => {
  const log = staffResources["access-logs"].serialize({
    code: "LOG-1", userName: "Test", action: "Login", status: "Success",
    timestamp: new Date("2026-11-04T20:15:00.000Z"),
  }, { symbol: "MMK", position: "after" });
  assert.equal(log.timestamp, "2026-11-05 02:45 AM");
});
