export const masterFieldSelectors: Record<string, string> = {
  units: "unitTypeId", residents: "residentTypeId", documents: "documentTypeId",
  staff: "staffTypeId", payments: "paymentMethodId", "utility-bills": "typeId",
  "internet-bills": "", "entertainment-bills": "",
  "gym-bookings": "room", "pool-bookings": "room", "meeting-bookings": "room",
  "bbq-bookings": "room", "event-bookings": "room",
};

export function masterValueEntries(values: { label: string; value: string }[] = []): [string, string][] {
  return values.map(({ label, value }) => [label, value]);
}
