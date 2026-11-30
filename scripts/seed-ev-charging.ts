import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const records = [
  { chargingNo: "DEMO-EV-001", resident: true, vehicleNo: "YGN-1234", chargerNo: "CH-001", startTime: "2026-11-28T02:00:00Z", endTime: "2026-11-28T03:30:00Z", energy: 18.5, amount: 9250, status: "Completed" },
  { chargingNo: "DEMO-EV-002", resident: false, vehicleNo: "MDY-5678", chargerNo: "CH-002", startTime: "2026-11-28T05:00:00Z", endTime: "2026-11-28T06:00:00Z", energy: 12, amount: 6000, status: "Completed" },
  { chargingNo: "DEMO-EV-003", resident: true, vehicleNo: "YGN-4321", chargerNo: "CH-001", startTime: "2026-11-29T04:00:00Z", endTime: null, energy: 6.2, amount: 3100, status: "Charging" },
  { chargingNo: "DEMO-EV-004", resident: false, vehicleNo: "NPY-2468", chargerNo: "CH-003", startTime: "2026-11-29T08:00:00Z", endTime: "2026-11-29T08:10:00Z", energy: 0, amount: 0, status: "Cancelled" },
  { chargingNo: "DEMO-EV-005", resident: true, vehicleNo: "YGN-6789", chargerNo: "CH-002", startTime: "2026-11-30T01:00:00Z", endTime: "2026-11-30T02:15:00Z", energy: 15.4, amount: 7700, status: "Completed" },
];

async function main() {
  for (const record of records) {
    await prisma.evChargingBill.upsert({
      where: { chargingNo: record.chargingNo },
      create: { ...record, startTime: new Date(record.startTime), endTime: record.endTime ? new Date(record.endTime) : null },
      update: {},
    });
  }
  console.log(`EV charging demo records available (${records.length}).`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
