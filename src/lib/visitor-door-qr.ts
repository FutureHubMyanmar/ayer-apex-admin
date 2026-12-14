export type VisitorDoorQr =
  | { status: "pending" }
  | { status: "ready"; path: string }
  | { status: "unavailable" };

export const visitorDoorQrSelection = { select: { status: true, personOrgIndexCode: true } } as const;

type PassQrState = {
  status: string;
  type: string;
  validTo: Date;
  doorCredential?: { status: string } | null;
};

export function isGatePassActive(pass: Pick<PassQrState, "status" | "type">) {
  return pass.status === "Active" || (pass.status === "Checked In" && pass.type === "Multiple Entry");
}

export function describeVisitorDoorQr(pass: PassQrState, path: string, now = new Date()): VisitorDoorQr | undefined {
  if (!pass.doorCredential) return undefined;
  if (!isGatePassActive(pass) || pass.validTo <= now) return { status: "unavailable" };
  if (pass.doorCredential.status === "Ready") return { status: "ready", path };
  if (["Pending", "Creating", "Reserved", "Updating"].includes(pass.doorCredential.status)) return { status: "pending" };
  return { status: "unavailable" };
}
