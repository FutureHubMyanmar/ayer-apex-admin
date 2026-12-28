import { z } from "zod";

export const logoUploadLimit = 5 * 1024 * 1024;
export const defaultLogoUrl = "/ayar-apex-emblem.svg";
export const brandFonts = ["Default", "Arial", "Segoe UI", "Myanmar Text"] as const;
const accent = z.string().regex(/^#[\da-f]{6}$/i);
const font = z.enum(brandFonts);
const logo = z.string().max(2048).refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value, "https://brand.invalid");
    return /^https?:$/.test(url.protocol) && (value.startsWith("/") || /^https?:\/\//i.test(value));
  } catch {
    return false;
  }
});

export const companyProfileSettings = z.object({
  primaryColor: accent.optional(),
  fontFamily: font.optional(),
  logoUrl: logo.optional(),
}).passthrough();

export function publicBranding(value: unknown) {
  const profile = z.record(z.unknown()).safeParse(value);
  const fields = profile.success ? profile.data : {};
  return {
    companyName: z.string().trim().min(1).max(160).catch("Ayer Apex").parse(fields.companyName),
    primaryColor: accent.catch("#b0163f").parse(fields.primaryColor),
    fontFamily: font.catch("Default").parse(fields.fontFamily),
    logoUrl: logo.catch("").parse(fields.logoUrl) || defaultLogoUrl,
  };
}
