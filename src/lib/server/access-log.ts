import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";

export async function writeAccessLog(userName: string, action: string, ipAddress: string | null, status = "Success") {
  try {
    await prisma.$transaction(async (tx) => {
      const code = await nextCode(tx, "LOG");
      await tx.accessLog.create({ data: { code, userName, action, ipAddress, status } });
    });
  } catch (err) {
    // Logging must never break the request that triggered it
    console.error("access log failed", err);
  }
}
