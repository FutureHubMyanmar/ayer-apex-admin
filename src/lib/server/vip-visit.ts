import { activeEmployeeRole } from "./employee-role";
import { nextCode } from "./codes";
import type { Tx } from "./resources/types";

export const vipStaffTypes = ["Manager", "Security"];

export function isVipStaff(staff: Parameters<typeof activeEmployeeRole>[0]) {
  const role = activeEmployeeRole(staff)?.name.toLowerCase();
  return vipStaffTypes.some(name => name.toLowerCase() === role);
}

export async function createVipVisit(tx: Tx, data: {
  description: string;
  host?: string | null;
  registeredAt: Date;
  vipIdentityId?: string | null;
  staffId?: string | null;
  unitId?: string | null;
  priority?: string;
}) {
  // VipIdentity also uses VIP- codes, but has a separate numbering sequence.
  const code = (await nextCode(tx, "VIP_VISIT")).replace("VIP_VISIT-", "VIP-");
  return tx.vipVisitor.create({ data: { ...data, code, status: "Pending" } });
}

export async function lockVip(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM vip_visitor WHERE id = ${id} FOR UPDATE`;
}

export const vipMobileInclude = {
  unit: { select: { unitNumber: true, building: { select: { name: true } } } },
  vipIdentity: { select: { displayName: true } },
  visitorImage: { select: { fileName: true, path: true } },
} as const;
