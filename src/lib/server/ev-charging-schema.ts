import { z } from "zod";

export const evChargingBillSchema = z.object({
  chargingNo: z.string().trim().min(1).max(100),
  resident: z.boolean(),
  vehicleNo: z.string().trim().min(1).max(100),
  chargerNo: z.string().trim().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }).nullable(),
  energy: z.number().finite().min(0).max(99999999999.999).multipleOf(0.001),
  amount: z.number().finite().min(0).max(999999999999.99).multipleOf(0.01),
  paymentMethod: z.enum(["AYA Pay", "Cash", "Banking"]).nullable(),
  status: z.enum(["Charging", "Completed", "Cancelled"]),
}).refine((bill) => !bill.endTime || new Date(bill.endTime) >= new Date(bill.startTime), {
  message: "End time must be after start time", path: ["endTime"],
});
