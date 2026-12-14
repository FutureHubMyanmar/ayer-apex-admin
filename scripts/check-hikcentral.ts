import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { z } from "zod";
import { createHikCentralOpenApiClient, hikCentralEnvironment } from "../src/lib/server/hikcentral/openapi";
import { createHikPersonClient, hikPersonId } from "../src/lib/server/hikcentral/person";
import { createHikCentralVisitorClient } from "../src/lib/server/hikcentral/visitor";

async function main() {
  const ca = process.env.NODE_EXTRA_CA_CERTS;
  if (ca && process.env.SKY_HAVEN_HIKCENTRAL_CA_CHILD !== "1") {
    if (!statSync(ca, { throwIfNoEntry: false })?.isFile()) throw new Error("NODE_EXTRA_CA_CERTS must point to the public CA file");
    const child = spawnSync(process.execPath, ["--import", "tsx", ...process.argv.slice(1)], {
      env: { ...process.env, SKY_HAVEN_HIKCENTRAL_CA_CHILD: "1" }, stdio: "inherit",
    });
    if (child.error) throw new Error("Could not load the configured CA");
    process.exitCode = child.status ?? 1;
    return;
  }
  const config = hikCentralEnvironment();
  const { post } = createHikCentralOpenApiClient(config);
  const version = z.object({ softVersion: z.string().regex(/^[A-Za-z0-9.() _-]{1,48}$/) })
    .parse(await post("/artemis/api/common/v1/version", {}));
  console.log("HikCentral OpenAPI reachable. Platform " + version.softVersion);

  if (!process.argv.includes("--legacy-visitor")) {
    await createHikPersonClient(config).assertStaticQr();
    console.log("Person static QR mode confirmed.");
    const orgIndexCode = hikPersonId.parse(process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ORG_ID);
    const orgSchema = z.object({ orgIndexCode: hikPersonId });
    const root = orgSchema.parse(await post("/artemis/api/resource/v1/org/rootOrg", {}));
    if (root.orgIndexCode === orgIndexCode) throw new Error("Choose a dedicated HikCentral Person department below the root.");
    const department = orgSchema.parse(await post("/artemis/api/resource/v1/org/orgIndexCode/orgInfo", { orgIndexCode }));
    if (department.orgIndexCode !== orgIndexCode) throw new Error("HikCentral returned a different Person department.");
    console.log("Configured Person department confirmed. Verify reader access in HikCentral.");
    return;
  }

  const visitor = createHikCentralVisitorClient(config);
  await visitor.assertStaticQr();
  console.log("Visitor static QR mode confirmed.");

  const levelId = z.coerce.number().int().positive().parse(process.env.INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_ID);
  const levelName = z.string().trim().min(1).parse(process.env.INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_NAME);
  await visitor.assertVisitorAccessLevel(levelId, levelName);
  console.log("Configured Visitor access level confirmed.");

  const testVisitorId = process.env.INTEGRATION_HIKCENTRAL_TEST_VISITOR_ID?.trim();
  if (testVisitorId) {
    await visitor.getQr(testVisitorId);
    console.log("HikCentral returned a valid Visitor QR image.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof z.ZodError ? "Missing settings or an unexpected HikCentral response."
    : error instanceof Error ? error.message : "HikCentral check failed.");
  process.exitCode = 1;
});
