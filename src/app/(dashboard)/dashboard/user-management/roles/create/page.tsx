import { ResourceCreatePage } from "@/components/crud/resource-create-page";

export default function CreateRolePage() {
  return <ResourceCreatePage resource="roles" section="Roles" listHref="/dashboard/user-management/roles" title="Create Role" />;
}
