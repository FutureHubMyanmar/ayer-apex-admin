export function isBbqFacility(title: string, icon?: string | null) {
  return icon === "bbq" || /\b(?:bbq|barbecue|barbeque)\b|အကင်/i.test(title);
}
