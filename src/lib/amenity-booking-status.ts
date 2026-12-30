export const bookingTypes = {
  GYM: "Gym", POOL: "Swimming Pool", MEETING: "Meeting Room", BBQ: "BBQ Area", EVENT: "Event Hall",
};

export const bookingStatuses = ["Pending", "Approved", "Cancelled", "Completed"] as const;

export const bookingStatusColors = {
  Pending: "orange",
  Approved: "green",
  Cancelled: "red",
  Completed: "blue",
} as const satisfies Record<(typeof bookingStatuses)[number], string>;

export function bookingStatusLabel(status: string) {
  if (status === "Confirmed") return "Approved";
  if (status === "Rejected" || status === "Unavailable") return "Cancelled";
  return status;
}

export function bookingStatusColor(status: string) {
  const label = bookingStatusLabel(status);
  return Object.hasOwn(bookingStatusColors, label)
    ? bookingStatusColors[label as keyof typeof bookingStatusColors]
    : "gray";
}
