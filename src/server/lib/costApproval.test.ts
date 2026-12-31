import { describe, expect, it, vi } from "vitest";
import { requireCostApproval, withCostGate } from "@/server/lib/costApproval";

describe("cost approval", () => {
  it("stops an unapproved request before it pays, with the whole price", async () => {
    const pay = vi.fn();
    const lookup = async (usd: number, delayMs: number) => {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      await requireCostApproval(usd);
      pay();
    };
    const { result, costUsd } = await withCostGate(false, () =>
      // The second price arrives after the first lookup already stopped.
      Promise.all([lookup(0.02, 0), lookup(0.03, 40)]).catch(
        (error: Error) => error.message,
      ),
    );
    expect(result).toBe("COST_NOT_APPROVED");
    expect(costUsd).toBeCloseTo(0.05);
    expect(pay).not.toHaveBeenCalled();
  });

  it("never quotes or spends credit for a saved lookup, even with an approval", async () => {
    for (const approved of [false, true]) {
      const result = await withCostGate(
        approved,
        () => requireCostApproval(0.026).catch((error: Error) => error.message),
        "saved",
      );
      expect(result).toEqual({ result: "COST_NOT_APPROVED", costUsd: 0 });
    }
  });

  it("lets approved requests, free work and background jobs through", async () => {
    await expect(
      withCostGate(true, () => requireCostApproval(1)),
    ).resolves.toMatchObject({ costUsd: 0 });
    await expect(
      withCostGate(false, () => requireCostApproval(0)),
    ).resolves.toMatchObject({ costUsd: 0 });
    await expect(requireCostApproval(1)).resolves.toBeUndefined();
  });
});
