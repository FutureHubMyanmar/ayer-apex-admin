import { Badge, Group, type SelectProps } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { bookingStatusColor, bookingStatusLabel } from "@/lib/amenity-booking-status";

export function BookingStatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge variant="light" color={bookingStatusColor(status)} fw={700}>
    {label ?? bookingStatusLabel(status)}
  </Badge>;
}

export function BookingStatusDot({ status }: { status: string }) {
  return <span aria-hidden="true" style={{
    width: 8, height: 8, flexShrink: 0, borderRadius: "50%",
    backgroundColor: `var(--mantine-color-${bookingStatusColor(status)}-filled)`,
  }} />;
}

export const renderBookingStatusOption: NonNullable<SelectProps["renderOption"]> = ({ option, checked }) => (
  <Group gap="xs" wrap="nowrap" w="100%">
    <BookingStatusDot status={option.value} />
    {option.label}
    {checked && <IconCheck size={14} aria-hidden="true" style={{ marginInlineStart: "auto" }} />}
  </Group>
);
