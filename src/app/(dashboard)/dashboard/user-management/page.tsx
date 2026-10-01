import { redirect } from "next/navigation";

// There is no User Management overview; send "Back" links to the users list.
export default function UserManagementPage() {
  redirect("/dashboard/user-management/users");
}
