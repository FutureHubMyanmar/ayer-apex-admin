import { ResourceCreatePage } from "@/components/crud/resource-create-page";

export default function CreateUserPage() {
  return <ResourceCreatePage resource="users" section="Users" listHref="/dashboard/user-management/users" title="Create User" />;
}
