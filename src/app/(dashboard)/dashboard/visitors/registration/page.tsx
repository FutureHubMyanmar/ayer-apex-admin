import { VisitorRegistration } from "@/components/visitor/visitor-registration";

export const dynamic = "force-dynamic";

export default function VisitorRegistrationPage({ searchParams }: { searchParams: { status?: string | string[] } }) {
  const initialStatus = searchParams.status === "Active" ? "Active" : null;
  return <VisitorRegistration key={initialStatus ?? "all"} initialStatus={initialStatus} />;
}
