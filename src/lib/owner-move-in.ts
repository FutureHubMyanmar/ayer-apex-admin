type ResidentMoveIn = { name: string; residentType: string; moveInDate: string; phone: string };
type CompletedMoveIn = { residentName: string; date: string; phone: string };

const isRecordedDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date);
const normalizePhone = (phone: string) => phone.replace(/\D/g, "").replace(/^(?:00)?959/, "09");
const isOwner = ({ residentType }: ResidentMoveIn) => residentType.trim().toLowerCase() === "owner";

export function firstOwnerMoveInDate(residents: ResidentMoveIn[], moves: CompletedMoveIn[]) {
  const dates = residents.filter(isOwner).map(({ moveInDate }) => moveInDate);

  for (const move of moves) {
    const named = residents.filter((resident) => resident.name === move.residentName);
    const phone = normalizePhone(move.phone);
    const matches = named.length > 1 && phone ? named.filter((resident) => normalizePhone(resident.phone) === phone) : named;
    if (matches.length === 1 && isOwner(matches[0])) dates.push(move.date);
  }

  return dates.filter(isRecordedDate).sort()[0] ?? null;
}
