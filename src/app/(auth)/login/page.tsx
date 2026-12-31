import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthPanel } from "@/components/auth/auth-panel";

export default async function LoginPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const searchParams = await props.searchParams;
  const session = await getServerSession(authOptions);
  const callback = searchParams.callbackUrl;
  const destination = typeof callback === "string" && callback.startsWith("/dashboard/")
    ? callback : "/dashboard";

  if (session?.user.active) {
    redirect(destination);
  }

  return (
    <AuthPanel title="Sign in to your account" compact>
      <AuthForm destination={destination} />
    </AuthPanel>
  );
}
