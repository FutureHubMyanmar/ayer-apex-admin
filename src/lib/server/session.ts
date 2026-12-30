import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

export const ADMIN_ROLES = ["Super Admin", "Admin"];
export const MANAGER_ROLES = [...ADMIN_ROLES, "Manager"];

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export async function requireSession(roles?: string[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !session.user.active) throw new HttpError(401, "Unauthorized");
  if (roles && !roles.includes(session.user.role ?? "")) {
    throw new HttpError(403, "You do not have permission to perform this action");
  }
  return session;
}

export async function requireModuleSession(permission: string, roles?: string[]) {
  const session = await requireSession(roles);
  if (!session.user.permissions?.includes(permission)) {
    throw new HttpError(403, "Module access denied");
  }
  return session;
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
}

/** Wraps a route handler so thrown HttpError / Zod / Prisma errors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err: any) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
      }
      if (err?.name === "ZodError") {
        return NextResponse.json({ error: "Validation failed", details: err.flatten() }, { status: 400 });
      }
      if (err?.code === "P2002") {
        const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "value";
        return NextResponse.json({ error: `A record with this ${target} already exists` }, { status: 409 });
      }
      if (err?.code === "P2025") {
        return NextResponse.json({ error: "Record not found" }, { status: 404 });
      }
      if (err?.code === "P2003") {
        return NextResponse.json({ error: "This record is still referenced by other records" }, { status: 409 });
      }
      console.error(err);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}
