import { NextResponse } from "next/server";
import { z } from "zod";
import dayjs from "dayjs";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const DEFAULT_INVENTORY_ITEMS = [
  { id: "inv_1", code: "INV-E01", name: "LED Tube Light 18W", category: "Electrical", unit: "pcs", quantity: 14, minThreshold: 5 },
  { id: "inv_2", code: "INV-P02", name: 'Brass Ball Valve 1/2"', category: "Plumbing", unit: "pcs", quantity: 2, minThreshold: 5 },
  { id: "inv_3", code: "INV-P03", name: "Teflon Thread Seal Tape", category: "Plumbing", unit: "rolls", quantity: 18, minThreshold: 4 },
  { id: "inv_4", code: "INV-AC04", name: "Split AC Filter Mesh 1.5HP", category: "HVAC", unit: "pcs", quantity: 6, minThreshold: 3 },
  { id: "inv_5", code: "INV-H05", name: "Heavy Duty Door Closer", category: "Hardware", unit: "pcs", quantity: 3, minThreshold: 2 },
  { id: "inv_6", code: "INV-C06", name: "Multi-surface Disinfectant 5L", category: "Cleaning", unit: "bottles", quantity: 8, minThreshold: 2 },
];

const DEFAULT_INVENTORY_REQUESTS = [
  {
    id: "req_inv_1",
    code: "REQ-INV-001",
    itemName: 'Brass Ball Valve 1/2"',
    category: "Plumbing",
    quantityRequested: 10,
    unit: "pcs",
    urgency: "Urgent",
    reason: "Low stock - critically needed for tower B riser pipe replacements",
    status: "Approved",
    requestedBy: "Service Team",
    requestedAt: dayjs().subtract(2, "days").format("YYYY-MM-DD 10:30"),
  },
  {
    id: "req_inv_2",
    code: "REQ-INV-002",
    itemName: "R32 Refrigerant Gas Cylinder",
    category: "HVAC",
    quantityRequested: 2,
    unit: "tanks",
    urgency: "High",
    reason: "Upcoming summer seasonal air conditioning servicing for club house and gym",
    status: "Pending",
    requestedBy: "Service Team",
    requestedAt: dayjs().subtract(1, "days").format("YYYY-MM-DD 14:15"),
  },
  {
    id: "req_inv_3",
    code: "REQ-INV-003",
    itemName: "Heavy Duty Door Hinges",
    category: "Hardware",
    quantityRequested: 12,
    unit: "pcs",
    urgency: "Normal",
    reason: "Routine replacement for elevator lobby fire doors",
    status: "Delivered",
    requestedBy: "Service Team",
    requestedAt: dayjs().subtract(5, "days").format("YYYY-MM-DD 09:00"),
  },
];

export const GET = handle(async (req: Request) => {
  await requireStaff(req);
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "items";

  if (type === "requests") {
    const setting = await prisma.setting.findUnique({ where: { key: "service_inventory_requests" } });
    if (!setting) {
      await prisma.setting.create({
        data: { key: "service_inventory_requests", value: DEFAULT_INVENTORY_REQUESTS },
      });
      return NextResponse.json(DEFAULT_INVENTORY_REQUESTS);
    }
    return NextResponse.json(setting.value);
  }

  // Items
  const setting = await prisma.setting.findUnique({ where: { key: "service_inventory_items" } });
  if (!setting) {
    await prisma.setting.create({
      data: { key: "service_inventory_items", value: DEFAULT_INVENTORY_ITEMS },
    });
    return NextResponse.json(DEFAULT_INVENTORY_ITEMS);
  }
  return NextResponse.json(setting.value);
});

const newRequestBody = z.object({
  itemName: z.string().min(1),
  category: z.string().default("General"),
  quantityRequested: z.number().int().positive(),
  unit: z.string().default("pcs"),
  urgency: z.enum(["Normal", "High", "Urgent"]).default("Normal"),
  reason: z.string().default(""),
});

export const POST = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = newRequestBody.parse(await req.json());

  const setting = await prisma.setting.findUnique({ where: { key: "service_inventory_requests" } });
  const currentRequests: any[] = setting && Array.isArray(setting.value) ? (setting.value as any[]) : [...DEFAULT_INVENTORY_REQUESTS];

  const codeNumber = Math.floor(100 + Math.random() * 900);
  const newRequest = {
    id: `req_inv_${Date.now()}`,
    code: `REQ-INV-${codeNumber}`,
    itemName: input.itemName,
    category: input.category,
    quantityRequested: input.quantityRequested,
    unit: input.unit,
    urgency: input.urgency,
    reason: input.reason,
    status: "Pending",
    requestedBy: staff.name || "Service Team",
    requestedAt: dayjs().format("YYYY-MM-DD HH:mm"),
  };

  const updatedRequests = [newRequest, ...currentRequests];
  await prisma.setting.upsert({
    where: { key: "service_inventory_requests" },
    create: { key: "service_inventory_requests", value: updatedRequests },
    update: { value: updatedRequests },
  });

  return NextResponse.json(newRequest, { status: 201 });
});

