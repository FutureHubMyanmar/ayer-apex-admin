/**
 * Pilot-only URL/session contract for the Visitor Approvals list (Phase 1).
 * Shareable, non-sensitive values (status, sort, page) live in the URL;
 * private search text and the host-unit filter stay in sessionStorage so a
 * detail -> back navigation restores the previous context without leaking
 * them into URLs (rules.md section 3.4).
 */

export const APPROVAL_PATH = "/dashboard/visitors/approval";
export const APPROVAL_STATUSES = ["Pending", "Approved", "Rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export type ApprovalStatusFilter = "All" | ApprovalStatus;
export type ApprovalSortKey = "visitor" | "hostUnit" | "gate" | "requestedAt" | "status" | "code";

export interface ApprovalListContext {
  status: ApprovalStatusFilter;
  sort: ApprovalSortKey | null;
  dir: "asc" | "desc";
  page: number;
  /** Private (session only) */
  unit: string | null;
  /** Private (session only) */
  search: string;
}

export const DEFAULT_APPROVAL_CONTEXT: ApprovalListContext = {
  status: "All",
  sort: null,
  dir: "asc",
  page: 1,
  unit: null,
  search: "",
};

const SORT_KEYS: ApprovalSortKey[] = ["visitor", "hostUnit", "gate", "requestedAt", "status", "code"];

export const isApprovalStatus = (v: string | null | undefined): v is ApprovalStatus =>
  !!v && (APPROVAL_STATUSES as readonly string[]).includes(v);

export const isSortKey = (v: string | null | undefined): v is ApprovalSortKey =>
  !!v && (SORT_KEYS as readonly string[]).includes(v);

/** Read allowlisted values from the URL; invalid values fall back to defaults. */
export function parseApprovalListParams(get: (key: string) => string | null): ApprovalListContext {
  const statusParam = get("status");
  const sortParam = get("sort");
  const pageParam = Number(get("page"));
  return {
    status: statusParam === "All" || !statusParam ? "All" : isApprovalStatus(statusParam) ? statusParam : "All",
    sort: isSortKey(sortParam) ? sortParam : null,
    dir: get("dir") === "desc" ? "desc" : "asc",
    page: Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1,
    unit: null,
    search: "",
  };
}

/** Canonical list URL: only non-default values are written. */
export function buildApprovalListHref(ctx: Partial<ApprovalListContext>): string {
  const params = new URLSearchParams();
  if (ctx.status && ctx.status !== "All") params.set("status", ctx.status);
  if (ctx.sort) {
    params.set("sort", ctx.sort);
    if (ctx.dir === "desc") params.set("dir", "desc");
  }
  if (ctx.page && ctx.page > 1) params.set("page", String(Math.floor(ctx.page)));
  const qs = params.toString();
  return qs ? `${APPROVAL_PATH}?${qs}` : APPROVAL_PATH;
}

const STORAGE_KEY = "skyhaven:visitor-approval-return";

export function saveApprovalReturnContext(ctx: ApprovalListContext) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
  } catch {
    /* storage unavailable (private mode, SSR) — URL context still works */
  }
}

export function loadApprovalReturnContext(): ApprovalListContext | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ApprovalListContext>;
    return {
      status: isApprovalStatus(parsed.status) || parsed.status === "All" ? (parsed.status as ApprovalStatusFilter) : "All",
      sort: isSortKey(parsed.sort) ? parsed.sort : null,
      dir: parsed.dir === "desc" ? "desc" : "asc",
      page:
        typeof parsed.page === "number" && parsed.page >= 1 && parsed.page <= 10000
          ? Math.floor(parsed.page)
          : 1,
      unit: typeof parsed.unit === "string" && parsed.unit ? parsed.unit.slice(0, 64) : null,
      search: typeof parsed.search === "string" ? parsed.search.slice(0, 100) : "",
    };
  } catch {
    return null;
  }
}

/** href for breadcrumb/back links back to the list with the previous context. */
export function approvalReturnHref(): string {
  return buildApprovalListHref(loadApprovalReturnContext() ?? DEFAULT_APPROVAL_CONTEXT);
}
