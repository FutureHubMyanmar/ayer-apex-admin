import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ApiEndpointDirectory, type ApiRoute } from "@/components/dashboard/api-endpoint-directory";

// Injected into the server bundle so packaged desktop installs do not need the source tree.
declare const PROJECT_API_ROUTES: ApiRoute[];

export default async function ApiEndpointsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  if (!session.user.permissions?.includes("settings")) redirect("/dashboard");
  return <ApiEndpointDirectory routes={PROJECT_API_ROUTES} />;
}
