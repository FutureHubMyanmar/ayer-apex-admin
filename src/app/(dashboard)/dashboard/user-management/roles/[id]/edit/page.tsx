import { ResourceEditPage } from "@/components/crud/resource-edit-page";

export default function EditRolePage() {
  return <ResourceEditPage resource="roles" listHref="/dashboard/user-management/roles" resourceLabel="Role" />;
}
