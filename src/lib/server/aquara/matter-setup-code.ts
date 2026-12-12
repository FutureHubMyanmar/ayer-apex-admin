import { HttpError } from "@/lib/server/session";

export async function parseMatterSetupCode(value: string) {
  const codecs = await import("@matter/types/schema");
  try {
    const code = value.trim();
    if (code.startsWith("MT:")) {
      const payloads = codecs.QrPairingCodeCodec.decode(code);
      if (payloads.length !== 1) throw new Error("One hub at a time");
      return { passcode: payloads[0].passcode, identifier: { longDiscriminator: payloads[0].discriminator } };
    }
    const data = codecs.ManualPairingCodeCodec.decode(code.replace(/[\s-]/g, ""));
    if (data.shortDiscriminator === undefined) throw new Error("Missing discriminator");
    return { passcode: data.passcode, identifier: { shortDiscriminator: data.shortDiscriminator } };
  } catch { throw new HttpError(400, "Use the current 11/21-digit Matter code or MT: QR payload from Aqara Home."); }
}
