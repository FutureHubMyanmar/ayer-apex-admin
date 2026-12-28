import sharp from "sharp";
import { createHash } from "node:crypto";
import { HttpError } from "./session";
import { logoUploadLimit } from "@/lib/branding";

export const logoSettingKey = "company-logo-image";

export async function prepareCompanyLogo(file: FormDataEntryValue | null) {
  if (!file || typeof file === "string" || !file.size) throw new HttpError(400, "Choose an image file.");
  if (file.size > logoUploadLimit) throw new HttpError(413, "Choose an image of 5 MB or less.");
  let bytes: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {limitInputPixels: 25_000_000});
    const {format} = await image.metadata();
    if (!format || !["png","jpeg","webp"].includes(format)) throw new Error("Unsupported image");
    bytes = await image.rotate().resize({width:1024,height:1024,fit:"inside",withoutEnlargement:true}).webp({quality:92}).toBuffer();
  } catch {
    throw new HttpError(400, "Choose a valid PNG, JPEG or WebP image up to 25 megapixels.");
  }
  const version = createHash("sha256").update(bytes).digest("hex");
  return {version,base64:bytes.toString("base64")};
}
