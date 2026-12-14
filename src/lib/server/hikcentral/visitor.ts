import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { createHikCentralOpenApiClient, type HikCentralConfig } from "./openapi";
import { decodeHikCentralQr } from "./qr-image";

const qrPath = "/artemis/api/visitor/v1/visitor/qr/get";
const visitorIdSchema = z.string().trim().min(1).max(64).regex(/^[^\x00-\x1f\x7f]+$/);

const qrSchema = z.object({
  qRCodeInfo: z.object({
    qrCodeImage: z.string().min(1).max(2 * 1024 * 1024).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    // HikCentral can return -1 when the visitor QR has no dynamic validity window.
    validDuration: z.number().int().min(-1).optional(),
  }),
});
const accessLevelPage = z.object({
  total: z.number().int().nonnegative(),
  list: z.array(z.object({ privilegeGroupId: z.coerce.string(), privilegeGroupName: z.string() })),
});

export function createHikCentralVisitorClient(input: HikCentralConfig, request: typeof fetch = fetch) {
  const { serverOrigin, post } = createHikCentralOpenApiClient(input, request);

  return {
    serverOrigin,
    async assertStaticQr() {
      const data = await post("/artemis/api/visitor/v1/baseConfig/get", {});
      if (!z.object({ baseConfig: z.object({ qRCodeMode: z.literal(0) }) }).safeParse(data).success) {
        throw new Error("HikCentral Visitor must use static QR mode for stored visitor QR images");
      }
    },
    async assertVisitorAccessLevel(id: number, name: string) {
      const pageSize = 100;
      for (let pageNo = 1; ; pageNo++) {
        const { total, list } = accessLevelPage.parse(await post("/artemis/api/acs/v1/privilege/group", { type: 2, pageNo, pageSize }));
        if (list.some(level => level.privilegeGroupId === String(id) && level.privilegeGroupName === name)) return;
        if (!list.length || pageNo * pageSize >= total) break;
      }
      throw new Error("The configured access level was not found in HikCentral's Visitor access levels");
    },
    async reserve(pass: { code: string; visitorName: string; validFrom: Date; validTo: Date },
      accessLevel: { id: number; name: string }, visitorGroupName: string, qrUseLimit: 0 | 1 = 1) {
      const timestamp = (value: Date) => appDayjs(value).format("YYYY-MM-DDTHH:mm:ssZ");
      const name = Array.from(pass.visitorName.replace(/[\x00-\x1f\x7f'/\\:*?"<>|]/g, " ").trim()).slice(0, 100).join("");
      const accessLevelList = [{ accessLevel: { id: accessLevel.id, baseInfo: { name: accessLevel.name } } }];
      const accessInfo = { electrostaticDetectionType: 0, qrCodeValidNum: qrUseLimit, accessLevelList };
      const data = await post("/artemis/api/visitor/v2/appointment", {
        appointStartTime: timestamp(pass.validFrom),
        appointEndTime: timestamp(pass.validTo),
        visitReasonType: 2,
        visitorInfoList: [{ VisitorInfo: {
          visitorGivenName: name || pass.code,
          visitorFamilyName: pass.code,
          visitorGroupName,
          gender: 0,
          remark: pass.code,
          accessInfo,
        } }],
        accessInfo,
      });
      const reservation = z.object({ appointRecordId: visitorIdSchema, visitorId: visitorIdSchema }).safeParse(data);
      if (!reservation.success) throw new Error("HikCentral did not confirm a visitor reservation");
      return reservation.data;
    },
    async getQr(visitorId: string) {
      const id = visitorIdSchema.safeParse(visitorId);
      if (!id.success) throw new Error("Missing or invalid HikCentral settings (visitorId)");
      return readQrImage(await post(qrPath, { visitorId: id.data }));
    },
    async revoke(appointRecordId: string) {
      await post("/artemis/api/visitor/v1/visitor/out", { appointRecordId });
    },
  };
}

function readQrImage(data: unknown) {
  const qr = qrSchema.safeParse(data);
  if (!qr.success) throw new Error("HikCentral did not return a visitor QR image");
  const { qrCodeImage, validDuration } = qr.data.qRCodeInfo;
  return {
    ...decodeHikCentralQr(qrCodeImage),
    validDurationMinutes: validDuration === -1 ? null : validDuration ?? null,
  };
}

