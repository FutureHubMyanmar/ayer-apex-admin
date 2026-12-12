import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { MatterPairJobView } from "@/lib/aquara-contracts";
import { HttpError } from "@/lib/server/session";
import { matterAdapter, type MatterAdapter } from "./matter-adapter";
import { parseMatterSetupCode } from "./matter-setup-code";
import { hubOperationRunning, pairHub } from "./matter-service";

const jobs = new Map<string, MatterPairJobView>();
export const pairingJobFor = (hubId: string) => [...jobs.values()].reverse().find(job => job.hubId === hubId) ?? null;

export function clearPairingJobs(hubId: string) {
  for (const [id, job] of jobs) if (job.hubId === hubId && job.state !== "running") jobs.delete(id);
}

export async function startPairingJob(db: PrismaClient, hubId: string, setupCode: string, adapter: MatterAdapter = matterAdapter) {
  const running = pairingJobFor(hubId);
  if (running?.state === "running") return { ...running };
  await parseMatterSetupCode(setupCode);
  const hub = await db.aquaraHub.findUnique({ where: { id: hubId } });
  if (!hub) throw new HttpError(404, "Hub not found");
  if (hub.commissionedAt) throw new HttpError(409, "Hub is already paired. Use Refresh Devices to reconnect.");
  // Check again after asynchronous validation so concurrent HTTP requests share one job.
  const existing = pairingJobFor(hubId);
  if (existing?.state === "running") return { ...existing };
  if ([...jobs.values()].some(job => job.state === "running")) throw new HttpError(409, "Another hub is being paired. Wait for it to finish.");
  const job: MatterPairJobView = { id: randomUUID(), hubId, state: "running", phase: "discovering", startedAt: new Date().toISOString(), finishedAt: null, error: null };
  jobs.set(job.id, job);
  if (jobs.size > 30) jobs.delete(jobs.keys().next().value!);
  // Return the HTTP response before loading the SDK or beginning network commissioning.
  setImmediate(() => {
    void pairHub(db, hubId, setupCode, adapter, phase => { job.phase = phase; }).then(
      () => { job.state = "done"; },
      error => {
        if (job.phase === "importing") {
          job.state = "done";
          job.warning = "Hub paired. Device import could not complete. Use Refresh Devices to try again.";
          return;
        }
        job.state = "failed";
        job.error = error instanceof HttpError ? error.message : "Matter pairing could not complete.";
      },
    ).finally(() => { job.finishedAt = new Date().toISOString(); });
  });
  return { ...job };
}

export function matterHubView<T extends { id: string; status: string; commissionedAt: Date | null; nodeId: string | null }>(hub: T) {
  const job = pairingJobFor(hub.id);
  const busy = hubOperationRunning(hub.id) || job?.state === "running";
  const interrupted = ["Pairing", "Unpairing"].includes(hub.status) && !busy;
  const { nodeId, ...view } = hub;
  return { ...view, hasPairing: nodeId !== null, status: interrupted ? (hub.commissionedAt ? "Active" : "Unpaired") : hub.status, busy, pairingJob: job };
}
