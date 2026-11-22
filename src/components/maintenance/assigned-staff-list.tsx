import { List, Text } from "@mantine/core";
import type { StaffOption } from "@/lib/client/service-task-options";

export function AssignedStaffList({ staff, emptyLabel = "Unassigned" }: {
  staff: readonly StaffOption[];
  emptyLabel?: string;
}) {
  if (!staff.length) return <Text size="sm" c="dimmed">{emptyLabel}</Text>;
  return (
    <List size="sm" spacing="xs">
      {staff.map(person => {
        const details = [person.position, person.department].filter(Boolean).join(" · ");
        return (
          <List.Item key={person.id}>
            <Text size="sm" fw={600}>{person.name}</Text>
            {details && <Text size="xs" c="dimmed">{details}</Text>}
          </List.Item>
        );
      })}
    </List>
  );
}
