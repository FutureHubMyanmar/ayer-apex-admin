import { HttpError } from "@/lib/server/session";

export function mobilePageOptions(params: URLSearchParams) {
  if (!params.has("limit")) return null;

  const limit = Number(params.get("limit"));
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
    throw new HttpError(400, "Limit must be between 1 and 10.");
  }

  return { limit, after: params.get("after"), filter: params.get("filter") ?? "all" };
}

export function mobilePage<T>(
  rows: readonly T[],
  { limit, after }: NonNullable<ReturnType<typeof mobilePageOptions>>,
  key: (row: T) => string,
) {
  const anchor = after === null ? -1 : rows.findIndex(row => key(row) === after);
  if (after !== null && anchor === -1) {
    throw new HttpError(409, "This list has changed. Pull down to refresh.");
  }

  const end = anchor + 1 + limit;
  return {
    items: rows.slice(anchor + 1, end),
    nextCursor: end < rows.length ? key(rows[end - 1]) : null,
    totalCount: rows.length,
  };
}
