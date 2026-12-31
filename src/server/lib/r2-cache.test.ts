import { expect, it, vi } from "vitest";
import { withCostGate, requireCostApproval } from "./costApproval";
import { getCached, getCachedStrict } from "./r2-cache";

vi.mock("cloudflare:workers", () => ({
  env: {
    R2: {
      get: async (key: string) => {
        if (key.endsWith("expired") || key.endsWith("fresh")) {
          return {
            customMetadata: {
              expiresAt: key.endsWith("expired") ? "2001-01-01" : "2100-01-01",
            },
            text: async () => JSON.stringify(["saved"]),
          };
        }
        throw new Error("get: We encountered an internal error. (10001)");
      },
    },
  },
}));

it("reads an R2 outage as a cache miss, except for strict reads", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await getCached("backlinks:key")).toBeNull();
  expect(log.mock.calls).toEqual([["r2-cache.read failed"]]);
  await expect(getCachedStrict("serp-reads:key")).rejects.toThrow("10001");
});

it("only reopens expired search results while browsing, never expired receipts", async () => {
  const saved = await withCostGate(
    false,
    async () => [
      await getCached("expired", "lookup"),
      await getCachedStrict("expired", "fallback"),
      await getCachedStrict("expired"),
    ],
    "saved",
  );
  expect(saved).toEqual({ result: [["saved"], ["saved"], null], costUsd: 0 });
  expect(await getCached("expired", "lookup")).toBeNull();
  await expect(
    withCostGate(false, () => getCached("unavailable", "lookup"), "saved"),
  ).rejects.toThrow("10001");
});

it("quotes before refreshing even a fresh result and keeps the last snapshot on cancellation", async () => {
  const provider = vi.fn(async () => ["updated"]);
  const run = async () => {
    const cached = await getCached("fresh", "lookup");
    if (cached) return cached;
    await requireCostApproval(0.026);
    return provider();
  };
  const quote = await withCostGate(
    false,
    () => run().catch((error: Error) => error.message),
    "refresh",
  );
  expect(quote).toEqual({ result: "COST_NOT_APPROVED", costUsd: 0.026 });
  expect((await withCostGate(false, run, "saved")).result).toEqual(["saved"]);
  expect(provider).not.toHaveBeenCalled();
  expect((await withCostGate(true, run, "refresh")).result).toEqual([
    "updated",
  ]);
  expect(provider).toHaveBeenCalledTimes(1);
});
