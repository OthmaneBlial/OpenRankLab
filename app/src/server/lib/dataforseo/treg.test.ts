import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/runtime-env", () => ({
  // No DataForSEO key, only a treg key: calls go through treg.
  getOptionalEnvValue: vi.fn(async (name: string) =>
    name === "TREG_API_TOKEN" ? "treg-key" : undefined,
  ),
  getRequiredEnvValue: vi.fn(),
}));

import { dataforseoGet, dataforseoPost } from "@/server/lib/dataforseo/core";
import {
  getDataforseoFetch,
  getTregBalanceUsd,
} from "@/server/lib/provider-access";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DataForSEO through treg", () => {
  it("sends DataForSEO calls to treg's DataForSEO path", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        Response.json({ status_code: 20000, tasks: [] }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await dataforseoPost("/v3/backlinks/summary/live", [{ target: "a.com" }]);
    await dataforseoGet("/v3/serp/google/organic/task_get/advanced/abc");

    const [postUrl, postInit] = fetchMock.mock.calls[0];
    expect(postUrl).toBe(
      "https://treg.to/call/dataforseo/backlinks/summary/live",
    );
    expect(postInit?.body).toBe('[{"target":"a.com"}]');
    expect(new Headers(postInit?.headers).get("X-Treg-Token")).toBe("treg-key");
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://treg.to/call/dataforseo/serp/google/organic/task_get/advanced/abc",
    );
  });

  it("reads the balance left, and fails rather than report a wrong one", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => Response.json({ balance_usd: 4.2 }))
      .mockImplementationOnce(async () => Response.json({}, { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getTregBalanceUsd()).resolves.toBe(4.2);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://treg.to/billing");
    expect(new Headers(init?.headers).get("X-Treg-Token")).toBe("treg-key");
    await expect(getTregBalanceUsd()).rejects.toThrow("HTTP 401");
  });

  it("blames the treg balance only for a 402 treg made itself", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () =>
        Response.json(
          { error: "insufficient_balance" },
          { status: 402, headers: { "X-Treg-Error": "1" } },
        ),
      )
      // No X-Treg-Error: DataForSEO's own 402, relayed.
      .mockImplementationOnce(async () =>
        Response.json({ status_code: 40200 }, { status: 402 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      dataforseoPost("/v3/backlinks/summary/live", []),
    ).rejects.toThrow("Your Treg balance is empty");
    await expect(
      dataforseoPost("/v3/backlinks/summary/live", []),
    ).rejects.toThrow("Research provider HTTP 402");
  });

  it("keeps unavailable reports separate from team authentication errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json(
          { detail: "private input" },
          { status: 404, headers: { "X-Treg-Error": "1" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(dataforseoGet("/v3/unsupported")).rejects.toMatchObject({
      code: "TREG_UNAVAILABLE",
      details: { provider: "treg", providerStatus: "404" },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    "https://example.com/v3/backlinks/summary/live",
    "/v3/../billing",
    "/v3/%2E%2E/billing",
    "/sandbox/v3/backlinks/summary/live",
    "/v3/serp/google/locations/us#other",
  ])(
    "rejects unsupported operations before sending credit or credentials (%s)",
    async (path) => {
      const fetchMock = vi.fn<typeof fetch>();
      vi.stubGlobal("fetch", fetchMock);
      const request = await getDataforseoFetch();
      await expect(request(path)).rejects.toThrow("unavailable through Treg");
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("explains how to replace a rejected token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockImplementation(async () => {
        const response = Response.json(
          { error: "unauthorized" },
          { status: 401, headers: { "X-Treg-Error": "1" } },
        );
        // The Docker edition's runtime can't clone a fetched response.
        response.clone = () => {
          throw new TypeError(
            "Cannot clone a streaming response before consumption",
          );
        };
        return response;
      }),
    );

    await expect(
      dataforseoPost("/v3/backlinks/summary/live", []),
    ).rejects.toThrow("Treg refused the team token");
  });
});
