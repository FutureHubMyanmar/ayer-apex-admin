import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function imageKey() {
  const value = process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("HikCentral QR storage requires a 64-character hex key");
  return Buffer.from(value, "hex");
}

export function encryptImage(key: Buffer, id: string, image: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(id));
  return Buffer.concat([iv, cipher.update(image), cipher.final(), cipher.getAuthTag()]).toString("base64");
}

export function decryptImage(id: string, encryptedImage: string) {
  const encoded = Buffer.from(encryptedImage, "base64");
  const decipher = createDecipheriv("aes-256-gcm", imageKey(), encoded.subarray(0, 12));
  decipher.setAAD(Buffer.from(id));
  decipher.setAuthTag(encoded.subarray(-16));
  return Buffer.concat([decipher.update(encoded.subarray(12, -16)), decipher.final()]);
}
