import { notifications } from "@mantine/notifications";
import { api } from "./api";

export async function allowExport(resource: string) {
  try {
    await api("/api/page-export?resource=" + encodeURIComponent(resource));
    return true;
  } catch (error) {
    notifications.show({ color: "red", message: error instanceof Error ? error.message : "Export failed" });
    return false;
  }
}
