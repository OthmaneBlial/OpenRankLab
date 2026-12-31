import { AsyncLocalStorage } from "node:async_hooks";
import { AppError } from "@/server/lib/errors";

// A deployment that spends its own prepaid treg credit asks before each paid
// lookup made in the browser. The first request reads the caches, adds up
// what the rest would cost and stops before paying; the browser shows that
// price and sends the request again with the approval (src/start.ts). MCP
// tools, Workflows and cron jobs run outside a gate, so they never ask.

export type LookupMode = "saved" | "refresh";

interface CostGate {
  lookup?: LookupMode;
  approved: boolean;
  neededUsd: number;
}

const gates = new AsyncLocalStorage<CostGate>();

// Lookups that run side by side stop here one by one, and the first to throw
// ends the request. Waiting for the others makes the total complete.
const SETTLE_MS = 100;

export function lookupMode() {
  return gates.getStore()?.lookup;
}

/** Runs a browser request behind the gate. `costUsd` is what it still needs. */
export async function withCostGate<T>(
  approved: boolean,
  run: () => T | Promise<T>,
  lookup?: LookupMode,
): Promise<{ result: T; costUsd: number }> {
  const gate: CostGate = {
    approved: approved && lookup !== "saved",
    neededUsd: 0,
    lookup,
  };
  const result = await gates.run(gate, run);
  return { result, costUsd: approved ? 0 : gate.neededUsd };
}

/**
 * Stops the request unless spending up to `rawUsd` was approved. Every metered
 * call passes here. Work that pays in several steps, or that saves something
 * before it pays, also calls it first with the whole price: a request that
 * stops halfway starts over once it is approved.
 */
export async function requireCostApproval(rawUsd: number): Promise<void> {
  const gate = gates.getStore();
  if (!gate || gate.approved || rawUsd <= 0) return;
  // Opening a saved search must never price a cache miss, even with an approval header.
  if (gate.lookup === "saved") throw new AppError("COST_NOT_APPROVED");
  gate.neededUsd += rawUsd;
  let seen: number;
  do {
    seen = gate.neededUsd;
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  } while (gate.neededUsd !== seen);
  throw new AppError("COST_NOT_APPROVED");
}

/**
 * A streamed answer's headers, which carry the price, leave before its work
 * ends. Until the cost is approved that work stops before paying, so waiting
 * for it is quick.
 */
export async function settleBeforeStreaming(work: Promise<unknown>[]) {
  const gate = gates.getStore();
  if (gate && !gate.approved) await Promise.allSettled(work);
}
