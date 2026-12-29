import type { Session } from "../auth/claims";
import { now } from "../clock";
import type { Db } from "../db/types";
import { type CaseListItem, listQueue, type Page, type QueueTab } from "./reads";
import { runSweep } from "./sweep";

export const queueTab = (value: string | null | undefined, role: string): QueueTab =>
  value === "unassigned" ? "unassigned" : role === "supervisor" && (value === "escalations" || value === "department") ? value : "mine";

/** Deadlines are checked before the list is read, so nobody works from a stale one (PRD section 6). */
export async function loadQueue(db: Db, session: Session, tab: string | null | undefined, cursor: string | null | undefined): Promise<Page<CaseListItem> & { tab: QueueTab }> {
  await db.asApp((tx) => runSweep(tx, "deadlines"));
  const chosen = queueTab(tab, session.user.role);
  return db.asUser(session.claims, async (tx) => ({ tab: chosen, ...(await listQueue(tx, await now(tx), chosen, cursor)) }));
}
