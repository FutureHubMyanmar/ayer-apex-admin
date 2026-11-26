import { PrismaClient } from "@prisma/client";
import { loadEnvConfig } from "@next/env";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Optional, explicitly requested rename of the original demo towers. */
export async function renameSeedTowers(db: PrismaClient) {
  const [sapphire, ruby] = await db.$transaction([
    db.building.updateMany({
      where: { code: "BLD-001", name: "Tower A - Sapphire" },
      data: { name: "Tower C - Sapphire" },
    }),
    db.building.updateMany({
      where: { code: "BLD-002", name: "Tower B - Ruby" },
      data: { name: "Tower D - Ruby" },
    }),
  ]);
  return sapphire.count + ruby.count;
}

async function main() {
  if (!process.argv.includes("--rename-demo-towers")) {
    console.log("The main demo seed supplies the units. Existing building names are preserved.");
    return;
  }
  loadEnvConfig(fileURLToPath(new URL("../", import.meta.url)));
  const db = new PrismaClient();
  try {
    const renamed = await renameSeedTowers(db);
    console.log(`Updated ${renamed} tower names. The main demo seed supplies the units.`);
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    console.error("Could not update the seeded tower names.");
    process.exitCode = 1;
  });
}
