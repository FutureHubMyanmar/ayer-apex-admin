const months = "January February March April May June July August September October November December".split(" ");

export function billingMonth(value: string) {
  const parts = value.trim().toLowerCase().split(/[\s,./-]+/);
  if (parts.length !== 2) return;
  const [year, month] = /^\d{4}$/.test(parts[0]) ? parts : [parts[1], parts[0]];
  if (!/^\d{4}$/.test(year)) return;
  const index = /^\d{1,2}$/.test(month) ? Number(month) - 1 :
    months.findIndex(name => [name.toLowerCase(), name.slice(0, 3).toLowerCase()].includes(month));
  if (index < 0 || index > 11) return;
  return { key: year + "-" + String(index + 1).padStart(2, "0"), label: months[index].slice(0, 3) + " " + year };
}
