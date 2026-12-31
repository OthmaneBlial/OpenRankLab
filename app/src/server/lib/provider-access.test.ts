import { GATEWAY_ERROR_HEADER } from "@every-app/sdk/server";
import { UnsecuredJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";

const { workerEnv } = vi.hoisted(() => ({
  workerEnv: {} as Record<string, unknown>,
}));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));

import { serveEveryAppRequest } from "./gateway-attribution";
import {
  getContextFetch,
  getDataforseoFetch,
  hasProviderAccess,
} from "./provider-access";

afterEach(() => {
  for (const key of Object.keys(workerEnv)) delete workerEnv[key];
  vi.unstubAllGlobals();
});

const fetchMock = vi.fn<typeof fetch>();

function lastAuthorization() {
  const init = fetchMock.mock.calls.at(-1)?.[1];
  return new Headers(init?.headers).get("authorization");
}

describe("provider access with the deployment's own keys", () => {
  it("sends market requests only to Treg and Context.dev calls only with their own key", async () => {
    Object.assign(workerEnv, {
      AUTH_MODE: "cloudflare_access",
      TREG_API_TOKEN: "team-token",
      CONTEXT_API_KEY: "context-key",
    });
    fetchMock.mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await (
      await getDataforseoFetch()
    )("https://api.dataforseo.com/v3/x");
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe("https://treg.to/call/dataforseo/x");
    expect(new Headers(init?.headers).get("X-Treg-Token")).toBe("team-token");
    expect(init?.redirect).toBe("error");
    expect(lastAuthorization()).toBeNull();

    const contextFetch = await getContextFetch();
    await contextFetch?.("https://api.context.dev/v1/web/scrape/html");
    expect(lastAuthorization()).toBe("Bearer context-key");

    expect(await hasProviderAccess("dataforseo")).toBe(true);
    expect(await hasProviderAccess("context")).toBe(true);
  });

  it("does not start a search without a Treg token", async () => {
    expect(await hasProviderAccess("dataforseo")).toBe(false);
    await expect(getDataforseoFetch()).rejects.toMatchObject({
      code: "DATAFORSEO_AUTH_FAILED",
    });
  });

  it("has no Context.dev fetch without its key", async () => {
    workerEnv.AUTH_MODE = "local_noauth";
    expect(await getContextFetch()).toBeNull();
    expect(await hasProviderAccess("context")).toBe(false);
  });
});

describe("provider access behind an Every App gateway", () => {
  it("never uses a key on the deployment, and refuses without the gateway binding", async () => {
    Object.assign(workerEnv, {
      AUTH_MODE: "everyapp",
      EVERYAPP_APP_ID: "openseo",
      // Set by mistake: the gateway mode must not read it.
      TREG_API_TOKEN: "team-token",
    });

    await expect(getDataforseoFetch()).rejects.toMatchObject({
      code: "DATAFORSEO_AUTH_FAILED",
    });
  });
});

describe("treg behind the gateway", () => {
  it("only uses the gateway’s Treg token", async () => {
    const sent: string[] = [];
    const binding = {
      fetch: vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        const { pathname } = new URL(request.url);
        sent.push(`${request.method} ${pathname} ${await request.text()}`);
        if (pathname === "/api/integrations/treg") {
          return Response.json({ requested: true, ready: true });
        }
        if (pathname.startsWith("/api/integrations/treg/")) {
          return Response.json({ status_code: 20000 });
        }
        return Response.json(
          { code: "integration_not_configured" },
          {
            status: 503,
            headers: { [GATEWAY_ERROR_HEADER]: "integration_not_configured" },
          },
        );
      }),
    };
    Object.assign(workerEnv, {
      AUTH_MODE: "everyapp",
      EVERYAPP_APP_ID: "openseo",
      EVERY_APP_GATEWAY: binding,
    });

    const dataforseo = await getDataforseoFetch();
    const response = await dataforseo(
      "https://api.dataforseo.com/v3/backlinks/summary/live",
      { method: "POST", body: "[]" },
    );

    expect(await response.json()).toEqual({ status_code: 20000 });
    expect(sent).toEqual([
      "POST /api/integrations/treg/treg.to/call/dataforseo/backlinks/summary/live []",
    ]);
    expect(await hasProviderAccess("dataforseo")).toBe(true);
  });
});

describe("whose calls they are, behind the gateway", () => {
  const sent: Request[] = [];
  const binding = {
    fetch: vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return Response.json({ requested: true, configured: true, ready: true });
    }),
  };

  function gateway() {
    sent.length = 0;
    Object.assign(workerEnv, {
      AUTH_MODE: "everyapp",
      EVERYAPP_APP_ID: "openseo",
      EVERY_APP_GATEWAY: binding,
    });
  }

  it("forwards the identity of the request it serves", async () => {
    gateway();
    const token = new UnsecuredJWT({ org_id: "org_a" })
      .setExpirationTime("2m")
      .encode();
    const request = new Request("https://openseo.app.everyapp.com/", {
      headers: { "x-everyapp-identity": token },
    });
    const user = {
      id: "user_ana",
      email: "ana@example.com",
      orgId: "org_a",
      orgRole: "member" as const,
      channel: "web" as const,
      actor: { sub: "user_ana" },
      scopes: ["*"],
      jti: "jti_1",
    };

    const dataforseo = await serveEveryAppRequest(request, user, () =>
      getDataforseoFetch(),
    );
    await dataforseo("https://api.dataforseo.com/v3/serp/google/locations/us");

    const [call] = sent;
    expect(call.headers.get("x-everyapp-identity")).toBe(token);
  });

  it("makes work no request started the install's background work", async () => {
    gateway();
    const contextFetch = await getContextFetch();
    await contextFetch?.("https://api.context.dev/v1/web/scrape/html");

    const [call] = sent;
    expect(call.headers.get("x-everyapp-identity")).toBeNull();
    expect(call.headers.get("x-everyapp-org")).toBeNull();
  });
});
