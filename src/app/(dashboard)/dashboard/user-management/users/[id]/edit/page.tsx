import { ResourceEditPage } from "@/components/crud/resource-edit-page";

export default function EditUserPage() {
  return <ResourceEditPage resource="users" listHref="/dashboard/user-management/users" resourceLabel="User" />;
}
