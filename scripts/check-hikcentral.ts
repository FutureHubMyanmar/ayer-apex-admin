import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { isIP } from "node:net";
import { parseArgs } from "node:util";
import { z } from "zod";
import { createHikCentralOpenApiClient, hikCentralEnvironment } from "../src/lib/server/hikcentral/openapi";
import { createHikPersonClient, hikPersonId } from "../src/lib/server/hikcentral/person";
import { createHikCentralVisitorClient } from "../src/lib/server/hikcentral/visitor";

type OpenApiPost = ReturnType<typeof createHikCentralOpenApiClient>["post"];

async function findIntercomCameraByIp(post: OpenApiPost, ip: string) {
  if (!isIP(ip)) throw new Error("Use the door station IP as it appears in HikCentral Device Address.");

  const pageSize = 100;
  const maxPages = 10;
  const pageSchema = z.object({ total: z.coerce.number().int().nonnegative().optional(), list: z.array(z.record(z.unknown())).nullish() });
  const resources = [
    { type: "encodeDevice", path: "/artemis/api/resource/v1/encodeDevice/encodeDeviceList", ipKey: "encodeDevIp", idKey: "encodeDevIndexCode" },
    { type: "acsDevice", path: "/artemis/api/resource/v1/acsDevice/acsDeviceList", ipKey: "acsDevIp", idKey: "acsDevIndexCode" },
  ] as const;
  const reports = await Promise.allSettled(resources.map(async resource => {
    const deviceIds = new Set<string>();
    let devicesComplete = false;
    let devicesRead = 0;
    for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
      const { total, list } = pageSchema.parse(await post(resource.path, { pageNo, pageSize }));
      const rows = list ?? [];
      devicesRead += rows.length;
      for (const row of rows) {
        const id = row[resource.idKey];
        if (row[resource.ipKey] === ip && typeof id === "string" && id) deviceIds.add(id);
      }
      if (rows.length === 0 || (total === undefined ? rows.length < pageSize : devicesRead >= total)) {
        devicesComplete = true;
        break;
      }
    }

    const cameras: { cameraName: string; cameraIndexCode: string; deviceType: string }[] = [];
    if (!deviceIds.size) return { cameras, complete: devicesComplete, deviceFound: false };
    let camerasComplete = false;
    let camerasRead = 0;
    for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
      const { total, list } = pageSchema.parse(await post("/artemis/api/resource/v1/cameras", {
        pageNo, pageSize, deviceType: resource.type,
      }));
      const rows = list ?? [];
      camerasRead += rows.length;
      for (const row of rows) {
        const link = resource.type === "encodeDevice" ? row.encodeDevIndexCode : row.devIndexCode ?? row.DevIndexCode;
        if (typeof link === "string" && deviceIds.has(link) && typeof row.cameraIndexCode === "string" &&
          row.cameraIndexCode && typeof row.cameraName === "string" &&
          (row.devResourceType == null || row.devResourceType === resource.type)) {
          cameras.push({ cameraName: row.cameraName, cameraIndexCode: row.cameraIndexCode, deviceType: resource.type });
        }
      }
      if (rows.length === 0 || (total === undefined ? rows.length < pageSize : camerasRead >= total)) {
        camerasComplete = true;
        break;
      }
    }
    return { cameras, complete: devicesComplete && camerasComplete, deviceFound: true };
  }));

  const completed = reports.flatMap(report => report.status === "fulfilled" ? [report.value] : []);
  const cameras = completed.flatMap(report => report.cameras);
  if (cameras.length) console.table(cameras);
  if (completed.length !== resources.length || completed.some(report => !report.complete)) {
    for (const [index, report] of reports.entries()) {
      if (report.status === "rejected") {
        const error = report.reason instanceof z.ZodError ? "Unexpected resource response."
          : report.reason instanceof Error ? report.reason.message : "Resource request failed.";
        console.error(`${resources[index].type}: ${error}`);
      }
    }
    throw new Error("The IP lookup was incomplete. Check the resource permissions or search by the camera label in Live View.");
  }
  if (!cameras.length) {
    throw new Error(completed.some(report => report.deviceFound)
      ? "The device IP was found, but no linked camera resource is visible to this OpenAPI partner."
      : "The device IP is absent from the encoding and access control resources visible to this OpenAPI partner.");
  }
}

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
  const { values } = parseArgs({ args: process.argv.slice(2), options: {
    "legacy-visitor": { type: "boolean" },
    "intercom-find-camera": { type: "string" },
    "intercom-find-camera-ip": { type: "string" },
    "intercom-check-media": { type: "string" },
  } });
  if (Object.values(values).filter(Boolean).length > 1) throw new Error("Use one HikCentral check at a time.");
  const cameraIndexCode = values["intercom-check-media"]?.trim();
  if (cameraIndexCode !== undefined && (!cameraIndexCode || cameraIndexCode.length > 64 ||
    /^(?:REPLACE_WITH_)?CAMERA_INDEX_CODE$/i.test(cameraIndexCode))) {
    throw new Error("Use the actual cameraIndexCode returned by HikCentral camera lookup.");
  }

  const config = hikCentralEnvironment();
  const { post } = createHikCentralOpenApiClient(config);
  const version = z.object({ softVersion: z.string().regex(/^[A-Za-z0-9.() _-]{1,48}$/) })
    .parse(await post("/artemis/api/common/v1/version", {}));
  console.log("HikCentral OpenAPI reachable. Platform " + version.softVersion);

  if (values["intercom-find-camera-ip"] !== undefined) {
    await findIntercomCameraByIp(post, values["intercom-find-camera-ip"].trim());
    return;
  }

  if (values["intercom-find-camera"] !== undefined) {
    const name = values["intercom-find-camera"].trim();
    if (!name) throw new Error("Enter a camera name or part of its HikCentral Live View label.");
    const cameraName = Array.from(name).slice(0, 32).join("").trimEnd();
    if (cameraName !== name) console.log(`Searching HikCentral by camera name prefix: ${JSON.stringify(cameraName)}`);
    const result = z.object({ list: z.array(z.object({
      cameraIndexCode: z.string().min(1).max(64),
      cameraName: z.string(),
    })).nullish() }).safeParse(await post("/artemis/api/resource/v1/camera/advance/cameraList", {
      pageNo: 1, pageSize: 20, cameraName, deviceType: "encodeDevice,acsDevice",
    }));
    if (!result.success) throw new Error("HikCentral returned an unexpected camera list response.");
    const cameras = result.data.list ?? [];
    if (cameras.length === 0) throw new Error("No matching camera. Search using a short part of the camera name shown in HikCentral Live View.");
    console.table(cameras);
    return;
  }

  if (cameraIndexCode !== undefined) {
    const checks = [
      { name: "Live preview", path: "/artemis/api/video/v1/cameras/previewURLs", protocol: "rtsp_s", streamType: 0 },
      { name: "Two-way audio", path: "/artemis/api/video/v1/cameras/talkURLs", protocol: "rtsp" },
    ];
    const results = await Promise.allSettled(checks.map(async ({ path, protocol, streamType }) => {
      const data = await post(path, { cameraIndexCode, protocol, transmode: 1, streamType });
      z.object({ url: z.string().min(1) }).parse(data);
    }));
    for (const [index, result] of results.entries()) {
      const { name } = checks[index];
      if (result.status === "fulfilled") {
        console.log(`${name}: HikCentral issued a stream URL.`);
      } else {
        const message = result.reason instanceof z.ZodError ? "HikCentral did not return a stream URL."
          : result.reason instanceof Error ? result.reason.message : "HikCentral request failed.";
        console.error(`${name}: ${message}`);
        process.exitCode = 1;
      }
    }
    return;
  }

  if (!values["legacy-visitor"]) {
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
