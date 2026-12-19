import { isEvCharging } from "../invoice-charge";

export type LineItem = {
  sourceKey?: string;
  residentId?: string | null;
  description: string;
  quantity: number | string;
  unitPrice: number | string;
  custom?: boolean;
  useMonthlyFee?: boolean;
};

export const emptyLineItem: LineItem = { description: "", quantity: 1, unitPrice: "" };
export const maintenance = "Maintenance Fee";

export function feeChoices(utilities: { name: string; status: string; rate: unknown; unit?: string }[]) {
  const choices = [maintenance, "Parking Fee", "Late Fee"].map(value => ({
    value, label: value, price: "" as number | string,
  }));
  for (const { name, status, rate, unit } of utilities) {
    if (status !== "Active" || !name.trim() || isEvCharging(name)) continue;
    const value = `${name.trim()} Bill`;
    if (choices.some(choice => choice.value === value)) continue;
    choices.push({ value, label: unit ? `${value} (${unit})` : value, price: Number(rate) > 0 ? Number(rate) : "" });
  }
  return [...choices, { value: "other", label: "Other", price: "" }];
}

export function selectFee(choice: ReturnType<typeof feeChoices>[number]): LineItem {
  const custom = choice.value === "other";
  return {
    description: custom ? "" : choice.value,
    custom,
    quantity: 1,
    unitPrice: choice.price,
    useMonthlyFee: choice.value === maintenance,
  };
}

export function invoiceLines(items: LineItem[], monthlyFee: unknown) {
  return items.map(({ description, quantity, unitPrice, useMonthlyFee, sourceKey }) => ({
    ...(sourceKey ? { sourceKey } : {}),
    description: description.trim(),
    quantity: quantity === "" ? 1 : Number(quantity),
    unitPrice: useMonthlyFee ? (Number(monthlyFee) > 0 ? Number(monthlyFee) : "") : unitPrice,
  }));
}

export type UnitBills = {
  residents: { id: string; name: string }[];
  month: string;
  blockedCharges: string[];
  items: LineItem[];
};

export function visibleBills(bills: UnitBills | undefined, residentId: string | null, excluded: string[] = []) {
  return bills?.items.filter(item => (!item.residentId || item.residentId === residentId) && !excluded.includes(item.sourceKey!)) ?? [];
}
