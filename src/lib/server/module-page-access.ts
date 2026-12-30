import { notFound } from "next/navigation";
import { requireSession } from "./session";

/** Keep unauthorized pages and their server-rendered content out of the response. */
export async function requireModulePage(permission: string | undefined) {
  const session = await requireSession();
  if (!permission || !session.user.permissions?.includes(permission)) notFound();
}

export function moduleLayout(permission: string) {
  return async function ModuleLayout({ children }: { children: React.ReactNode }) {
    await requireModulePage(permission);
    return children;
  };
}
