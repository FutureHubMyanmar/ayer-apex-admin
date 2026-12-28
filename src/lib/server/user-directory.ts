import { prisma } from "@/lib/prisma";
import { dt, toRaw } from "./format";
import { filterMenuRows } from "./menu-filter";

const identity = {
  id: true, code: true, name: true, email: true, status: true, createdAt: true,
  roleId: true, role: { select: { name: true } },
} as const;

export async function userDirectory(query: URLSearchParams, skip: number, take: number) {
  const [users, employees, residents] = await prisma.$transaction([
    prisma.user.findMany({ select: { ...identity, lastLogin: true, staff: { select: { id: true } }, resident: { select: { id: true } } } }),
    prisma.staff.findMany({ where: { userId: null }, select: { ...identity, lastMobileLogin: true } }),
    prisma.resident.findMany({ where: { userId: null }, select: { ...identity, lastAppLogin: true } }),
  ]);
  function entry(record: (typeof residents)[number] | (typeof users)[number] | (typeof employees)[number],
    kind: string, source: string, login: Date | null) {
    return { id: source === "users" ? record.id : source + "/" + record.id, profileId: record.id, source, kind,
      code: record.code, name: record.name, email: record.email ?? "-", status: record.status,
      role: record.role?.name ?? "-", roleId: record.roleId, lastLogin: dt(login), _raw: toRaw(record) };
  }
  const rows = [
    ...users.map(row => entry(row, row.staff ? "Employee" : row.resident ? "Resident" : "User", "users", row.lastLogin)),
    ...employees.map(row => entry(row, "Employee", "staff", row.lastMobileLogin)),
    ...residents.map(row => entry(row, "Resident", "residents", row.lastAppLogin)),
  ];
  if (query.has("metadata")) return { total: rows.length, rows: rows.map(({ role, status }) => ({ role, status })) };
  rows.sort((a, b) => String(b._raw.createdAt).localeCompare(String(a._raw.createdAt)) || a.id.localeCompare(b.id));
  const matches = filterMenuRows(rows, "users", query);
  return { total: matches.length, rows: matches.slice(skip, skip + take) };
}
