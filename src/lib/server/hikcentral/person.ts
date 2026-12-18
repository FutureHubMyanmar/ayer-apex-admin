import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { HttpError } from "@/lib/server/session";
import { createHikCentralOpenApiClient, HikCentralApiError, hikCentralEnvironment, type HikCentralConfig } from "./openapi";
import { decodeHikCentralQr, hikImageType } from "./qr-image";

const personPath = "/artemis/api/resource/v1/person";
export const hikPersonId = z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/);
export const hikPersonCode = z.string().trim().regex(/^[A-Za-z0-9]{1,16}$/, "Use 1–16 letters or numbers");
const cardNumber = z.string().trim().regex(/^[0-9A-Fa-f]{1,32}$/, "Enter a card number");
const name = z.string().trim().min(1).max(100).regex(/^[^\x00-\x1f\x7f]+$/);
const timestamp = z.string().datetime({ offset: true });
const optionalCard = z.union([cardNumber, z.literal("")]).optional();
const personPhoneNumber = z.string().regex(/^\+?\d{7,15}$/);
const residentFloorNumber = z.number().int().min(1).max(999);
const residentRoomNumber = z.number().int().min(1).max(9999);
const hikPersonTime = (time: string | Date) => appDayjs(time).format("YYYY-MM-DDTHH:mm:ssZ");
const personDetails = z.object({
  personId: hikPersonId,
  orgIndexCode: hikPersonId.nullish(),
  personCode: z.string().nullish(),
  personName: z.string().nullish(),
  personGivenName: z.string().nullish(),
  personFamilyName: z.string().nullish(),
  endTime: z.string().nullish(),
  cards: z.array(z.object({ cardNo: cardNumber })).nullish(),
  personPhoto: z.object({ picUri: z.string().nullish(), picBigUri: z.string().nullish() }).nullish(),
});

export const hikPersonCreate = z.object({
  personCode: hikPersonCode,
  personGivenName: name,
  personFamilyName: name,
  cardNo: optionalCard,
  remark: z.string().trim().min(1).max(128).optional(),
  phoneNo: personPhoneNumber.optional(),
  residentFloorNo: residentFloorNumber.optional(),
  residentRoomNo: residentRoomNumber.optional(),
  beginTime: timestamp,
  endTime: timestamp,
}).strict().refine(({ beginTime, endTime }) => Date.parse(endTime) > Math.max(Date.parse(beginTime), Date.now()), {
  path: ["endTime"], message: "End time must follow the start time and be in the future",
});

export function visitorPersonPhone(value?: string | null) {
  const normalized = value?.trim().replace(/[ ().-]/g, "");
  const phone = personPhoneNumber.safeParse(normalized);
  return phone.success ? phone.data : undefined;
}

export function visitorResidentLocation(unit?: { unitNumber: string; floor: { level: number } | null } | null) {
  const room = unit?.unitNumber.trim().match(/^(?:Unit\s+)?(?:[A-Z][A-Z0-9]*-)?(\d{1,4})$/i)?.[1];
  const floorNumber = residentFloorNumber.safeParse(unit?.floor?.level);
  const roomNumber = residentRoomNumber.safeParse(Number(room));
  return {
    residentFloorNo: floorNumber.success ? floorNumber.data : undefined,
    residentRoomNo: roomNumber.success ? roomNumber.data : undefined,
  };
}

function summarize(person: z.output<typeof personDetails>) {
  return {
    id: person.personId,
    code: person.personCode ?? "",
    name: person.personName || [person.personGivenName, person.personFamilyName].filter(Boolean).join(" "),
    hasCard: Boolean(person.cards?.length),
    hasFace: Boolean(person.personPhoto?.picUri || person.personPhoto?.picBigUri),
  };
}

export function createHikPersonClient(config: HikCentralConfig, request?: typeof fetch) {
  const { serverOrigin, post } = createHikCentralOpenApiClient(config, request);
  async function findById(personId: string) {
    const result = personDetails.parse(await post(personPath + "/personId/personInfo", { personId }));
    if (result.personId !== personId) throw new Error("HikCentral returned a different Person ID");
    return result;
  }

  async function findDetailsByCode(personCode: string) {
    const result = personDetails.parse(await post(personPath + "/personCode/personInfo", { personCode }));
    if (result.personCode !== personCode) throw new Error("HikCentral returned a different Person code");
    return result;
  }

  async function assertStaticQr() {
    const mode = z.object({ type: z.number() }).parse(await post(personPath + "/qrcodeconfig/get", {}));
    if (mode.type !== 0) throw new HttpError(409, "The Person QR mode in HikCentral must be static");
  }

  return {
    serverOrigin,
    assertStaticQr,
    async findByCode(personCode: string) {
      return summarize(await findDetailsByCode(personCode));
    },
    async create({ cardNo, beginTime, endTime, ...fields }: z.output<typeof hikPersonCreate>, department?: string) {
      const orgIndexCode = department ?? z.object({ orgIndexCode: hikPersonId }).parse(
        await post("/artemis/api/resource/v1/org/rootOrg", {}),
      ).orgIndexCode;
      const personId = hikPersonId.parse(await post(personPath + "/single/add", {
        ...fields, orgIndexCode, beginTime: hikPersonTime(beginTime), endTime: hikPersonTime(endTime),
        ...(cardNo ? { cards: [{ cardNo }] } : {}),
      }));
      return {
        id: personId, code: fields.personCode, name: fields.personGivenName + " " + fields.personFamilyName,
        hasCard: Boolean(cardNo), hasFace: false,
      };
    },
    async findManagedPerson(identity: { code: string; cardNo: string; orgIndexCode: string; id?: string | null }) {
      let person: z.output<typeof personDetails>;
      try {
        person = await findDetailsByCode(identity.code);
      } catch (error) {
        if (error instanceof HikCentralApiError && error.code === "128") return null;
        throw error;
      }
      if ((identity.id && person.personId !== identity.id) ||
          (person.orgIndexCode && person.orgIndexCode !== identity.orgIndexCode) ||
          !person.cards?.some(card => card.cardNo === identity.cardNo)) {
        throw new Error("HikCentral Person no longer matches the Visitor credential");
      }
      return person.personId;
    },
    async remove(personId: string) {
      try {
        await post(personPath + "/single/delete", { personId });
      } catch (error) {
        if (!(error instanceof HikCentralApiError && error.code === "128")) throw error;
      }
    },
    async updateVisitorPerson(personId: string, fields: ReturnType<typeof visitorResidentLocation> & {
      personGivenName: string; phoneNo: string; beginTime: Date; endTime: Date;
    }) {
      await post(personPath + "/single/update", {
        personId, ...fields, beginTime: hikPersonTime(fields.beginTime), endTime: hikPersonTime(fields.endTime),
      });
    },
    async updateFace(personId: string, photo: Buffer) {
      await post(personPath + "/face/update", { personId, faceData: photo.toString("base64") });
      try {
        return { confirmed: summarize(await findById(personId)).hasFace };
      } catch {
        return { confirmed: false };
      }
    },
    async getStaticQr(personId: string, expectedCard?: string) {
      const [person] = await Promise.all([findById(personId), assertStaticQr()]);
      const endsAt = Date.parse(person.endTime ?? "");
      if (Number.isFinite(endsAt) && endsAt <= Date.now()) throw new HttpError(409, "This Person's validity period has ended");
      const cardNo = expectedCard
        ? person.cards?.find(card => card.cardNo === expectedCard)?.cardNo
        : person.cards?.[0]?.cardNo;
      if (!cardNo) throw new HttpError(409, "Assign a card in HikCentral before requesting a Person QR");
      const result = z.object({ qrcode: z.string() }).parse(await post(personPath + "/staticqrcode/get", { data: { cardNo } }));
      return decodeHikCentralQr(result.qrcode);
    },
  };
}

export function hikPersonClient() {
  if (process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED !== "true") throw new HttpError(404, "HikCentral Persons is disabled");
  try {
    return createHikPersonClient(hikCentralEnvironment());
  } catch {
    throw new HttpError(503, "HikCentral settings are incomplete");
  }
}

export async function runHikPersonAction<T>(action: () => Promise<T>, operation: "lookup" | "create" | "face" | "qr"): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof HikCentralApiError) {
      if (operation === "lookup" && error.code === "128") throw new HttpError(404, "Person code was not found in HikCentral");
      if (operation === "face" && error.code === "12") {
        throw new HttpError(502, "HikCentral rejected the face update (code 12). Upload the photo in the HikCentral Web Client.");
      }
      throw new HttpError(502, error.message);
    }
    const messages = {
      lookup: "Could not read the Person from HikCentral",
      create: "HikCentral did not confirm creation. Look up the Person code before retrying.",
      face: "HikCentral did not confirm the photo upload",
      qr: "Could not retrieve the Person QR from HikCentral",
    };
    throw new HttpError(502, messages[operation]);
  }
}

export async function readHikPersonPhoto(req: Request) {
  const limit = 2 * 1024 * 1024;
  if (Number(req.headers.get("content-length")) > limit) throw new HttpError(413, "Photo must be 2 MB or smaller");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Choose a JPEG or PNG photo");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new HttpError(413, "Photo must be 2 MB or smaller");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks);
  if (!hikImageType(bytes)) throw new HttpError(400, "Choose a JPEG or PNG photo");
  return bytes;
}
