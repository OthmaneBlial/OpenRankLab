import { env } from "cloudflare:workers";
import { afterEach, expect, it, vi } from "vitest";
import { labApi } from "./api";

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: async (name: string) =>
    name === "TREG_API_TOKEN" ? "test-key" : undefined,
}));
afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  [200, 200, "$0.00 USD. Add credit"],
  [307, 502, "Retry in a few minutes"],
  [401, 422, "replace the token"],
  [403, 422, "selected team"],
  [402, 422, "Treg billing"],
  [429, 429, "Wait before retrying"],
  [503, 502, "Retry in a few minutes"],
] as const)(
  "tests Treg with one free balance request and handles HTTP %i",
  async (status, expected, message) => {
    const mock = vi.fn<typeof fetch>(async () =>
      Response.json({ balance_usd: 0, private: "provider-data" }, { status }),
    );
    vi.stubGlobal("fetch", mock);
    const response = await labApi(
      new Request("https://example.com/api/lab/providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "test", provider: "treg", revision: 1 }),
      }),
      env,
    );
    expect(mock).toHaveBeenCalledTimes(1);
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe("https://treg.to/billing");
    expect(init?.redirect).toBe("manual");
    expect(new Headers(init?.headers).get("X-Treg-Token")).toBe("test-key");
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(message);
    expect(body).not.toMatch(/provider-data|test-key/);
  },
);

it.each(["Bearer", "X-Treg-Token:", "Authorization: Bearer"])(
  "rejects a pasted %s header before storing a team token",
  async (prefix) => {
    const response = await labApi(
      new Request("https://example.com/api/lab/providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "save",
          provider: "treg",
          revision: 0,
          values: { TREG_API_TOKEN: prefix + " example-test" },
        }),
      }),
      env,
    );
    expect(response.status).toBe(400);
    const message = await response.text();
    expect(message).toContain("Paste just the team token");
    expect(message).not.toContain("example-test");
  },
);
