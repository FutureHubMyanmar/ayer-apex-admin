import { VisitorRegistration } from "@/components/visitor/visitor-registration";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function VisitorRegistrationPage() {
  const session = process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED === "true" ? await getServerSession(authOptions) : null;
  return <VisitorRegistration showHikPeople={!!session?.user.active && ADMIN_ROLES.includes(session.user.role ?? "")} />;
}
