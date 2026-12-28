import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { EmployeeAccessProvider } from "@/components/staff/employee-access";
import { authOptions } from "@/lib/auth";

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  if (!session.user.permissions?.includes("staff")) redirect("/dashboard/overview/staff");

  const canManage = session.user.permissions.includes("users") && (session.user.role === "Admin" || session.user.role === "Super Admin");
  return <EmployeeAccessProvider value={{ canManage }}>{children}</EmployeeAccessProvider>;
}
