import type { DashboardSummary } from "@/lib/dashboard-summary";
import { api, ApiError } from "./api";

type Result = { data: DashboardSummary } | { status: number; error: string };
type RequestEntry = {
  key: string;
  trend: boolean;
  resolve: (summary: DashboardSummary) => void;
  reject: (error: unknown) => void;
};

// Batch only queries started together in this browser. React Query still owns
// the per-card cache, retries and invalidation across menus.
let pending: RequestEntry[] = [];
export function menuSummary(url: string, trend = false): Promise<DashboardSummary> {
  const key = /^\/api\/resources\/([a-z0-9-]+)\/summary$/.exec(url)?.[1];
  if (!key || typeof window === "undefined") return api(url + (trend ? "?trend=1" : ""));
  return new Promise((resolve, reject) => {
    if (!pending.length) queueMicrotask(flush);
    pending.push({ key, trend, resolve, reject });
  });
}

function flush() {
  const entries = pending;
  pending = [];
  const trends = new Set(entries.filter(entry => entry.trend).map(entry => entry.key));
  const cards = [...new Set(entries.map(entry => entry.key))].filter(key => !trends.has(key));
  // Each request supports one chart and up to 11 additional cards.
  for (const key of trends) {
    const batch = [key, ...cards.splice(0, 11)];
    void send(batch, true, entries.filter(entry => batch.includes(entry.key)));
  }
  while (cards.length) {
    const batch = cards.splice(0, 12);
    void send(batch, false, entries.filter(entry => batch.includes(entry.key)));
  }
}

async function send([first, ...others]: string[], trend: boolean, entries: RequestEntry[]) {
  const query = new URLSearchParams();
  if (trend) query.set("trend", "1");
  for (const key of others) query.append("also", key);
  const url = `/api/resources/${first}/summary` + (query.size ? "?" + query : "");
  try {
    const results: Record<string, Result> = others.length
      ? await api(url)
      : { [first]: { data: await api<DashboardSummary>(url) } };
    for (const entry of entries) {
      const result = results[entry.key];
      if ("data" in result) entry.resolve(result.data);
      else entry.reject(new ApiError(result.status, result.error));
    }
  } catch (error) {
    for (const entry of entries) entry.reject(error);
  }
}
