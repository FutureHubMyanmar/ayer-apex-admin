type StaffAssignmentRow = {
  id: string;
  name?: string;
  role?: string;
  status?: string;
  mobileAccess?: string;
};

/** Match maintenance assignment requirements without exposing password hashes. */
export function staffAssignmentOptions(rows: readonly StaffAssignmentRow[]) {
  return rows.map((staff) => {
    const reason = staff.status !== "Active"
      ? `Status: ${staff.status ?? "Unknown"}`
      : staff.mobileAccess !== "Enabled" ? "Mobile password not set" : null;
    const position = staff.role && staff.role !== "-" ? ` (${staff.role})` : "";
    const label = `${staff.name ?? staff.id}${position}`;
    return { value: staff.id, label: reason ? `${label} — ${reason}` : label, disabled: reason !== null };
  });
}
