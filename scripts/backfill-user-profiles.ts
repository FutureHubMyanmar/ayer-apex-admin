import { PrismaClient } from "@prisma/client";
import { createUserProfile, userProfileKind } from "../src/lib/server/resources/user-profile";

const db = new PrismaClient();
const preview = process.argv.includes("--dry-run");
const normalize = (value: string | null) => value?.trim().toLowerCase() ?? "";

async function backfill() {
  return db.$transaction(async tx => {
    const accounts = await tx.user.findMany({
      select: { id: true, code: true, name: true, email: true, status: true, roleId: true,
        role: { select: { name: true, profileKind: true } }, staff: { select: { id: true } },
        resident: { select: { id: true } } },
      orderBy: { id: "asc" },
    });
    const select = { id: true, name: true, email: true, userId: true } as const;
    const profiles = [
      ...(await tx.staff.findMany({ select })).map(row => ({ ...row, kind: "Employee" })),
      ...(await tx.resident.findMany({ select })).map(row => ({ ...row, kind: "Resident" })),
    ];
    const byEmail = new Map<string, typeof profiles>();
    for (const profile of profiles) {
      const email = normalize(profile.email);
      if (email) {
        const entries = byEmail.get(email) ?? [];
        entries.push(profile);
        byEmail.set(email, entries);
      }
    }
    const accountCounts = new Map<string, number>();
    for (const account of accounts) {
      const email = normalize(account.email);
      accountCounts.set(email, (accountCounts.get(email) ?? 0) + 1);
    }
    const summary = { alreadyLinked: 0, userOnly: 0, created: { Employee: 0, Resident: 0 },
      matched: { Employee: 0, Resident: 0 }, review: [] as string[] };
    for (const account of accounts) {
      if (account.staff || account.resident) { summary.alreadyLinked++; continue; }
      const kind = userProfileKind(account.role);
      if (kind !== "Employee" && kind !== "Resident") { summary.userOnly++; continue; }
      const email = normalize(account.email);
      const matches = byEmail.get(email) ?? [];
      const match = matches[0];
      if (!email || accountCounts.get(email) !== 1 || matches.length > 1 ||
          (match && (match.userId || match.kind !== kind || normalize(match.name) !== normalize(account.name)))) {
        summary.review.push(account.code);
        continue;
      }
      if (match) {
        if (!preview) {
          const where = { id: match.id, userId: null };
          const result = kind === "Resident"
            ? await tx.resident.updateMany({ where, data: { userId: account.id, roleId: account.roleId } })
            : await tx.staff.updateMany({ where, data: { userId: account.id, roleId: null } });
          if (result.count !== 1) throw new Error("Profile link changed for " + account.code);
        }
        summary.matched[kind]++;
      } else {
        // Older profiles without an email may represent the same person.
        if (profiles.some(p => normalize(p.name) === normalize(account.name) && p.kind === kind && !p.userId)) {
          summary.review.push(account.code);
          continue;
        }
        if (!preview) {
          const source = await tx.user.findUniqueOrThrow({ where: { id: account.id } });
          await createUserProfile(tx, source);
        }
        summary.created[kind]++;
      }
    }
    return summary;
  }, { isolationLevel: "Serializable", timeout: 120000 });
}

async function run() {
  for (let attempt = 1; ; attempt++) {
    try {
      console.log(JSON.stringify(await backfill(), null, 2));
      return;
    } catch (error) {
      if (attempt >= 3 || (error as { code?: string }).code !== "P2034") throw error;
    }
  }
}
run().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
