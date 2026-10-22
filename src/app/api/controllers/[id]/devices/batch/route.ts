import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";

const DEFAULT_8_COILS = [
  { name: "ဧည့်ခန်း မီး ၁ (Living Room Light 1)", coilAddress: 0, icon: "lightbulb" },
  { name: "ဧည့်ခန်း မီး ၂ (Living Room Light 2)", coilAddress: 1, icon: "lightbulb" },
  { name: "အိပ်ခန်း မီး (Bedroom Light)", coilAddress: 2, icon: "lightbulb" },
  { name: "မီးဖိုချောင် မီး (Kitchen Light)", coilAddress: 3, icon: "lightbulb" },
  { name: "ပန်ကာ (Ceiling Fan)", coilAddress: 4, icon: "fan" },
  { name: "အဲကွန်း (Air Conditioner)", coilAddress: 5, icon: "ac" },
  { name: "ရေစုပ်စက် / ရေပူစက် (Pump / Heater)", coilAddress: 6, icon: "pump" },
  { name: "စမတ် တံခါးလော့ခ် (Smart Door Lock)", coilAddress: 7, icon: "lock" },
];

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    const controller = await prisma.modbusController.findUnique({
      where: { id: params.id },
      include: { devices: true },
    });

    if (!controller) {
      return NextResponse.json({ error: "Controller not found" }, { status: 404 });
    }

    const existingAddrs = new Set(controller.devices.map((d) => d.coilAddress));
    const created = [];

    for (const c of DEFAULT_8_COILS) {
      if (!existingAddrs.has(c.coilAddress)) {
        const dev = await prisma.modbusDevice.create({
          data: {
            controllerId: params.id,
            name: c.name,
            coilAddress: c.coilAddress,
            icon: c.icon,
            code: `DEV-${params.id.slice(-4)}-${c.coilAddress}-${Date.now()}`,
            status: "Active",
          },
        });
        created.push(dev);
      }
    }

    return NextResponse.json({
      message: `Created ${created.length} default coils.`,
      devices: created,
    });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

