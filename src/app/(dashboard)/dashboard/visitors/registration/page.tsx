import { VisitorRegistration } from "@/components/visitor/visitor-registration";

export const dynamic = "force-dynamic";

export default async function VisitorRegistrationPage(props: { searchParams: Promise<{ status?: string | string[] }> }) {
  const searchParams = await props.searchParams;
  const initialStatus = searchParams.status === "Active" ? "Active" : null;
  return <VisitorRegistration key={initialStatus ?? "all"} initialStatus={initialStatus} />;
}
