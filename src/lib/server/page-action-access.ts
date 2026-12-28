import type { Session } from "next-auth";
import { actionKey, type PageAction } from "../page-actions";
import { HttpError } from "./session";

export function assertPageAction(session: Pick<Session, "user">, resource: string, action: PageAction) {
  if (session.user.hiddenSidebar?.includes(actionKey(resource, action))) {
    throw new HttpError(403, "Your role does not have permission to " + action + " on this page.");
  }
}
