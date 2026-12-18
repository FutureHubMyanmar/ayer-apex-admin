export function setupUrl(hubId?: string | null) {
  return hubId ? `/dashboard/aquara?hub=${encodeURIComponent(hubId)}` : "/dashboard/aquara";
}
