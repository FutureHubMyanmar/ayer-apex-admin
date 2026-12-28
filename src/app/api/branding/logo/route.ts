import { prisma } from "@/lib/prisma";
import { logoSettingKey } from "@/lib/server/company-logo";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const value = (await prisma.setting.findUnique({where:{key:logoSettingKey},select:{value:true}}))?.value;
  const version = new URL(request.url).searchParams.get("v");
  if (!value || typeof value !== "object" || Array.isArray(value) || !version || version !== value.version || typeof value.base64 !== "string") {
    return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  }
  return new Response(new Uint8Array(Buffer.from(value.base64,"base64")), { headers:{
    "Content-Type":"image/webp", "X-Content-Type-Options":"nosniff", "Cache-Control":"public, max-age=31536000, immutable",
  }});
}
