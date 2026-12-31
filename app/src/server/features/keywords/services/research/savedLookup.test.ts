import { expect, it, vi } from "vitest";
import { withCostGate } from "@/server/lib/costApproval";
import { research } from "./research";

const get = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: { R2: { get } } }));

it("reopens a paid search with zero results but never buys data on a saved miss", async () => {
  const request = {
    projectId: "empty-lookup",
    keywords: ["empty result"],
    locationCode: 2840,
    languageCode: "en",
    resultLimit: 150 as const,
    mode: "suggestions" as const,
    clickstream: false,
    groupKeywords: true,
  };
  const customer = {
    organizationId: "org_1",
    userId: "user_1",
    userEmail: "alice@example.com",
  };
  const lookup = () =>
    withCostGate(false, () => research(request, customer), "saved");
  const original = { rows: [], source: "suggestions", usedFallback: false };
  get
    .mockResolvedValueOnce({ text: async () => JSON.stringify(original) })
    .mockResolvedValueOnce(null);
  expect(await lookup()).toEqual({ result: original, costUsd: 0 });
  await expect(lookup()).rejects.toThrow("COST_NOT_APPROVED");
});
