const { PrismaClient } = require("@prisma/client");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");

dayjs.extend(utc);
dayjs.extend(timezone);

const prisma = new PrismaClient();
const slots = [
  { key: "gym-01", kind: "GYM", room: "Sky Fitness Center", day: 1, from: "08:00", to: "09:00", trainer: true, guests: 1, status: "Completed" },
  { key: "pool-02", kind: "POOL", room: "Infinity Swimming Pool", day: 2, from: "15:00", to: "16:30", guests: 4, status: "Confirmed" },
  { key: "meeting-03", kind: "MEETING", room: "Executive Meeting Room", day: 3, from: "10:00", to: "12:00", guests: 8, status: "Approved" },
  { key: "event-04", kind: "EVENT", room: "Grand Function & Event Hall", day: 4, from: "18:00", to: "21:00", guests: 38, status: "Confirmed" },
  { key: "meeting-04", kind: "MEETING", room: "Room B", day: 4, from: "13:00", to: "14:30", guests: 6, status: "Pending" },
  { key: "pool-07", kind: "POOL", room: "Infinity Swimming Pool", day: 7, from: "09:00", to: "10:00", guests: 3, status: "Cancelled" },
  { key: "meeting-09", kind: "MEETING", room: "Board Room", day: 9, from: "14:00", to: "16:00", guests: 12, status: "Approved" },
  { key: "event-19", kind: "EVENT", room: "Grand Function & Event Hall", day: 19, from: "11:00", to: "15:00", guests: 24, status: "Pending" },
];

async function main() {
  const zone = "Asia/Yangon";
  const month = process.argv[2] ?? dayjs().tz(zone).format("YYYY-MM");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Pass an optional month in YYYY-MM format.");

  const data = slots.map(({ key, day, from, to, ...booking }) => {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    return {
      ...booking, code: `BK-SEED-${month.replace("-", "")}-${key.toUpperCase()}`,
      startAt: dayjs.tz(`${date}T${from}`, zone).toDate(), endAt: dayjs.tz(`${date}T${to}`, zone).toDate(),
      note: "Seeded calendar booking",
    };
  });
  const { count } = await prisma.amenityBooking.createMany({ data, skipDuplicates: true });
  console.log(`Booking calendar ${month}: ${count} added, ${data.length - count} existing records kept.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
