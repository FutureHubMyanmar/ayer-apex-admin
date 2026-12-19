export const portalMethod = "AYA Pay";
export const portalCode = "DEMO-PORTAL";

export function paymentMethodLabel(method?: { code?: string; name: string } | null) {
  return method?.code === portalCode ? portalMethod : method?.name;
}

// Preserve historical references in storage. Only portal references used this prefix.
export function portalReference(reference?: string | null) {
  return reference?.replace(/^DEMO-/, "") ?? null;
}
