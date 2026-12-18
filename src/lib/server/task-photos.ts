import sharp from "sharp";
import { HttpError } from "./session";

const stages = ["before_image", "after_image"] as const;
const maxBytes = 5 * 1024 * 1024;

async function normalize(value: unknown, stage: string) {
  let bytes: Buffer;
  if (typeof value === "string") {
    const raw = value.replace(/^data:image\/(jpeg|png|webp);base64,/i, "");
    if (raw.length > Math.ceil(maxBytes / 3) * 4) throw new HttpError(413, "Maximum photo size is 5 MB");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) throw new HttpError(400, "Invalid " + stage);
    bytes = Buffer.from(raw, "base64");
  } else if (value instanceof Blob) {
    if (value.size > maxBytes) throw new HttpError(413, "Maximum photo size is 5 MB");
    bytes = Buffer.from(await value.arrayBuffer());
  } else throw new HttpError(400, "Invalid " + stage);
  if (bytes.length > maxBytes) throw new HttpError(413, "Maximum photo size is 5 MB");
  try {
    const image = sharp(bytes, { limitInputPixels: 25000000 });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || (meta.pages ?? 1) > 1) throw Error();
    return await image.rotate().resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    throw new HttpError(400, stage + " must be a valid JPEG, PNG or WebP up to 25 megapixels");
  }
}

export async function readTaskUpdate(req: Request) {
  if (Number(req.headers.get("content-length")) > 14 * 1024 * 1024) throw new HttpError(413, "Task upload too large");
  let body: Record<string, unknown>;
  try {
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      body = Object.fromEntries(form);
      if (typeof body.materials === "string") body.materials = JSON.parse(body.materials);
    } else body = await req.json();
    if (!body || typeof body !== "object") throw Error();
  } catch {
    throw new HttpError(400, "Invalid task update");
  }
  const photos = [];
  for (const stage of stages) {
    const fields = stage === "before_image"
      ? ["starImage", "startImage", "startPhoto", stage]
      : ["completionImage", "completionPhoto", stage];
    const value = fields.map(field => body[field]).find(item => item != null && item !== "");
    if (value != null && value !== "") photos.push({ stage, data: await normalize(value, stage) });
  }
  return { body, photos };
}
