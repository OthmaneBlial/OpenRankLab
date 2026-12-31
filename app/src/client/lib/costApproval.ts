import { useSyncExternalStore } from "react";
import { queryClient } from "@/client/tanstack-db";

/** One request waiting for the person to accept its price. */
interface CostAsk {
  usd: number;
  answer: (approved: boolean) => void;
}

const listeners = new Set<() => void>();
let asks: readonly CostAsk[] = [];

function setAsks(next: readonly CostAsk[]) {
  asks = next;
  for (const listener of listeners) listener();
}

/** Every request waiting now: a page that loads several asks once for all. */
export function useCostAsks(): readonly CostAsk[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => asks,
    () => asks,
  );
}

/** Asks in the cost dialog. An aborted request stops asking. */
export function askToSpend(
  usd: number,
  signal?: AbortSignal | null,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const ask: CostAsk = {
      usd,
      answer: (approved) => {
        setAsks(asks.filter((other) => other !== ask));
        resolve(approved);
      },
    };
    signal?.addEventListener("abort", () => ask.answer(false), { once: true });
    setAsks([...asks, ask]);
  });
}

export function refreshTregBalance() {
  void queryClient.invalidateQueries({ queryKey: ["tregBalance"] });
}
