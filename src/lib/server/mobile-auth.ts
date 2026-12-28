import { activeEmployeeRole, employeeLoginInclude } from "./employee-role";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { HttpError, MANAGER_ROLES } from "@/lib/server/session";
import { rolePermissions } from "@/lib/service-permissions";

/**
 * Bearer tokens for the resident mobile app. Residents are not admin users, so they
 * don't get a next-auth session; instead the app sends `Authorization: Bearer <token>`.
 *
 * Token = base64url(payload).base64url(HMAC-SHA256(payload, NEXTAUTH_SECRET)).
 * The payload carries a fingerprint of the password hash, so changing or clearing a
 * resident's app password signs them out of every device.
 */

const TTL_SECONDS = 60 * 60 * 24 * 30;

type Payload = { sub: string; pv: string; exp: number; iat?: number; kind?: "resident" | "staff" };

const secret = () => {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("NEXTAUTH_SECRET is not set");
  return s;
};
const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest();
const fingerprint = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);

export function issueToken(residentId: string, passwordHash: string) {
  const payload: Payload = { sub: residentId, pv: fingerprint(passwordHash), exp: Math.floor(Date.now() / 1000) + TTL_SECONDS, kind: "resident" };
  const body = b64(JSON.stringify(payload));
  return `${body}.${b64(sign(body))}`;
}

export function issueStaffToken(staffId: string, passwordHash: string) {
  const payload: Payload = { sub: staffId, pv: fingerprint(passwordHash), iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + TTL_SECONDS, kind: "staff" };
  const body = b64(JSON.stringify(payload));
  return `${body}.${b64(sign(body))}`;
}

function readToken(token: string): Payload | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = sign(body);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

/** Compares phone numbers by digits only, treating +959… and 09… as the same number. */
export const normalizePhone = (v: string) => {
  const digits = v.replace(/\D/g, "");
  return digits.startsWith("959") ? `0${digits.slice(2)}` : digits;
};

export const residentInclude = { unit: { include: { floor: true, building: true } }, residentType: true } as const;

/** Resolves the signed-in resident from the Authorization header, or throws 401. */
export async function requireResident(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const payload = token ? readToken(token) : null;
  if (!payload || (payload.kind && payload.kind !== "resident")) throw new HttpError(401, "Please sign in again");

  const resident = await prisma.resident.findUnique({ where: { id: payload.sub }, include: residentInclude });
  if (!resident?.appPassword || resident.status !== "Active" || fingerprint(resident.appPassword) !== payload.pv) {
    throw new HttpError(401, "Please sign in again");
  }
  return resident;
}

export async function requireStaff(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const payload = token ? readToken(token) : null;
  if (!payload || payload.kind !== "staff") throw new HttpError(401, "Please sign in again");

  const staff = await prisma.staff.findUnique({
    where: { id: payload.sub },
    include: employeeLoginInclude,
  });
  const password = staff?.mobilePassword ?? staff?.user?.password;
  if (!staff || !activeEmployeeRole(staff) || !password || fingerprint(password) !== payload.pv || (staff.mobileLogoutAt && (!payload.iat || payload.iat <= Math.floor(staff.mobileLogoutAt.getTime() / 1000)))) {
    throw new HttpError(401, "Please sign in again");
  }
  const user = staff.user && { status: staff.user.status, role: staff.user.role };
  return { staff: { ...staff, user, mobilePassword: password } };
}

export function isManagerStaff(staff: MobileStaff["staff"]) {
  return MANAGER_ROLES.includes(activeEmployeeRole(staff)?.name ?? "");
}

export function isSecurityStaff(staff: MobileStaff["staff"]) {
  return ["security", "security guard"].includes(activeEmployeeRole(staff)?.name.trim().toLowerCase() ?? "");
}

export type MobileStaff = Awaited<ReturnType<typeof requireStaff>>;

export async function canReadMobileManagerData(staff: MobileStaff["staff"]) {
  return isManagerStaff(staff) && rolePermissions(activeEmployeeRole(staff)?.permissions).includes("maintenance");
}

export async function requireServiceStaff(req: Request) {
  const context = await requireStaff(req);
  if (!rolePermissions(activeEmployeeRole(context.staff)?.permissions).includes("maintenance")) {
    throw new HttpError(403, "Service permission required");
  }
  return context;
}

export function staffProfileOf(staff: MobileStaff["staff"]) {
  const role = activeEmployeeRole(staff)?.name ?? null;
  const staffType = role?.toLowerCase() === "technician" ? "Service" : role;
  return {
    id: staff.id,
    code: staff.code,
    name: staff.name,
    email: staff.email,
    phone: staff.phone,
    position: staff.position,
    department: staff.department,
    status: staff.status,
    role, staffType,
  };
}

export type MobileResident = Awaited<ReturnType<typeof requireResident>>;

/** The resident's unit id, required for anything tied to a unit (bills, requests, passes). */
export function requireUnit(resident: MobileResident) {
  if (!resident.unitId) throw new HttpError(400, "Your account is not linked to a unit yet. Please contact the management office.");
  return resident.unitId;
}

export async function profileOf(r: MobileResident) {
  const {residentModuleRows}=await import("./native-modules");
  const [unit]=await residentModuleRows("units",r,r.unit ? [r.unit] : [],["unit-number","floor-id","building-id"]);
  const [floor]=await residentModuleRows("floors",r,unit?.floor ? [unit.floor] : [],["name"]);
  const [building]=await residentModuleRows("buildings",r,unit?.building ? [unit.building] : [],["name"]);
  return {
    qrUrl: r.unitId && process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED === "true" &&
      process.env.INTEGRATION_HIKCENTRAL_RESIDENT_ORG_ID?.trim() ? "/api/mobile/me/qr" : null,
    id: r.id,
    code: r.code,
    name: r.name,
    phone: r.phone,
    email: r.email,
    type: r.residentType?.name ?? null,
    unit: unit
      ? { id: unit.id, number: unit.unitNumber, floor: floor?.name ?? null, building: building?.name ?? null }
      : null,
  };
}

export function staffModuleActor(staff:MobileStaff["staff"]) {return {id:staff.userId ?? staff.id,roleId:activeEmployeeRole(staff)?.id ?? null,department:staff.department};}
