import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ApiEndpointDirectory } from "@/components/dashboard/api-endpoint-directory";
import apiRoutes from "@/lib/server/api-route-catalog";

export default async function ApiEndpointsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  if (!session.user.permissions?.includes("settings")) redirect("/dashboard");
  return <ApiEndpointDirectory routes={apiRoutes} />;
}
