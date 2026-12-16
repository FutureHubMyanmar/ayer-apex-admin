import { getServerSession } from "next-auth/next";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canManageHikCentral } from "@/lib/server/hikcentral-access";

export default async function IntegrationsLayout({ children }: { children: React.ReactNode }) {
  if (!canManageHikCentral(await getServerSession(authOptions))) notFound();
  return children;
}
