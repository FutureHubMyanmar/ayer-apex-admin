import { getServerSession } from "next-auth/next";
import { notFound } from "next/navigation";
import { HikCentralPeople } from "@/components/visitor/hikcentral-people";
import { authOptions } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function HikCentralPeoplePage() {
  if (process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED !== "true") notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user.active || !ADMIN_ROLES.includes(session.user.role ?? "")) notFound();
  return <HikCentralPeople />;
}
