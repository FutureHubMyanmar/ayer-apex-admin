const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");
const jpegSignature = Buffer.from("ffd8ff", "hex");

export function hikImageType(image: Buffer): "image/png" | "image/jpeg" | null {
  if (image.subarray(0, pngSignature.length).equals(pngSignature)) return "image/png";
  if (image.subarray(0, jpegSignature.length).equals(jpegSignature)) return "image/jpeg";
  return null;
}

export function decodeHikCentralQr(value: string) {
  const encoded = value.replace(/^data:image\/(png|jpeg);base64,/i, "");
  if (encoded.length > 2 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error("HikCentral returned invalid QR image data");
  }
  const image = Buffer.from(encoded, "base64");
  const contentType = hikImageType(image);
  const canonical = image.toString("base64");
  if (!contentType || (encoded !== canonical && encoded !== canonical.replace(/=+$/, ""))) {
    throw new Error("HikCentral returned an invalid PNG or JPEG QR image");
  }
  return { image, contentType };
}

export function hikQrResponse(image: Buffer, contentType: "image/png" | "image/jpeg") {
  return new Response(Uint8Array.from(image), { headers: {
    "Content-Type": contentType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
