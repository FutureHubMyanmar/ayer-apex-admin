const { PrismaClient } = require("@prisma/client");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");

dayjs.extend(utc);
dayjs.extend(timezone);

const prisma = new PrismaClient();
const samples = [
  {
    code: "PM-DEMO-001",
    equipment: "Demo Backup Generator",
    location: "Basement B2",
    day: 0,
    frequency: "Weekly",
    status: "Completed",
    checklist: ["Record equipment readings", "Review inspection log"],
  },
  {
    code: "PM-DEMO-002",
    equipment: "Demo Water Pump",
    location: "Tower A Pump Room",
    day: 1,
    frequency: "Weekly",
    checklist: ["Review pressure readings", "Check for visible leaks"],
  },
  {
    code: "PM-DEMO-003",
    equipment: "Demo Fire Alarm",
    location: "Tower A Lobby",
    day: 2,
    frequency: "Monthly",
    checklist: ["Review panel alerts", "Record inspection results"],
  },
  {
    code: "PM-DEMO-004",
    equipment: "Demo Water Pump",
    location: "Tower A Pump Room",
    day: 3,
    frequency: "Monthly",
    status: "Upcoming",
    checklist: ["Review service log", "Check vibration readings"],
  },
  {
    code: "PM-DEMO-005",
    equipment: "Demo Passenger Lift",
    location: "Tower B Lift Lobby",
    day: 3,
    frequency: "Monthly",
    checklist: ["Review maintenance log", "Check door sensor status"],
  },
  {
    code: "PM-DEMO-006",
    equipment: "Demo HVAC Unit",
    location: "Tower B Roof",
    day: 4,
    frequency: "Weekly",
    status: "Upcoming",
    checklist: ["Check filter condition", "Record temperature readings"],
  },
  {
    code: "PM-DEMO-007",
    equipment: "Demo Emergency Lighting",
    location: "Common Area Level 1",
    day: 5,
    frequency: "Monthly",
    status: "Cancelled",
    checklist: ["Inspect corridor fixtures", "Record any defects"],
  },
  {
    code: "PM-DEMO-008",
    equipment: "Demo Backup Generator",
    location: "Basement B2",
    day: 7,
    frequency: "Weekly",
    checklist: ["Record equipment readings", "Review inspection log"],
  },
  {
    code: "PM-DEMO-009",
    equipment: "Demo HVAC Unit",
    location: "Tower B Roof",
    day: 9,
    frequency: "Weekly",
    checklist: ["Check filter condition", "Record temperature readings"],
  },
];

async function main() {
  const today = dayjs().tz("Asia/Yangon").startOf("day");
  const monday = today.subtract((today.day() + 6) % 7, "day");
  const data = samples.map(({ day, status = "Scheduled", ...task }) => {
    const due = monday.add(day, "day");
    const isClosed = status === "Completed" || status === "Cancelled";
    return {
      ...task,
      status: !isClosed && due.isBefore(today, "day") ? "Overdue" : status,
      nextDue: due.toDate(),
      lastService: status === "Completed" ? due.toDate() : null,
      assignedTo: "Demo Maintenance Team",
      notes: "[Preventive timeline sample] Sample task for Calendar, Timeline, and List.",
    };
  });

  const { count } = await prisma.preventiveTask.createMany({ data, skipDuplicates: true });
  console.log(`Preventive Schedule demo: ${count} added, ${data.length - count} existing tasks kept.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
