import { createHash } from "node:crypto";
import { describe, it, expect, vi } from "vitest";
import { labDatabase } from "../../../tests/fixtures/lab-database";
import { ownerAccess, type AccessEnv } from "./access";
vi.mock("cloudflare:workers", () => ({ env: { AUTH_MODE: "local_noauth" } }));

const origin = "https://example.com";
const key = "a".repeat(64);
const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");
function setup() {
  const { DB, sqlite } = labDatabase();
  const env: AccessEnv = {
    AUTH_MODE: "local_noauth",
    BETTER_AUTH_URL: origin,
    OWNER_DIGEST: hash(key),
    MCP_DIGEST: hash("b".repeat(64)),
    BETTER_AUTH_SECRET: "c".repeat(64),
    DB,
  };
  const next = vi.fn(async () => new Response("dashboard"));
  function call(
    path: string,
    headers: Record<string, string> = {},
    body?: string,
  ) {
    return ownerAccess(
      new Request(origin + path, {
        headers,
        method: body === undefined ? "GET" : "POST",
        body:
          body === undefined ? undefined : new URLSearchParams({ key: body }),
      }),
      env,
      next,
    );
  }
  return { env, next, call, sqlite };
}

describe("private installation", () => {
  it("identifies the active build without exposing installation settings", async () => {
    const { call, next } = setup();
    const response = await call("/api/health");
    expect(response.headers.get("x-openranklab-build")).toBeTruthy();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ status: "ok" });
    expect(next).not.toHaveBeenCalled();
  });
  it("fails closed and never bootstraps a visitor", async () => {
    const { call, next, env } = setup();
    expect(
      (await call("/api/auth/sign-up/email", { origin }, "bad")).status,
    ).toBe(401);
    expect(
      (await call("/", { accept: "text/html" })).headers.get("location"),
    ).toBe("/login");
    expect(
      (await call("/login", { origin: "https://other.example.com" }, key))
        .status,
    ).toBe(403);
    expect((await call("/login", { origin }, "bad")).status).toBe(401);
    env.OWNER_DIGEST = undefined;
    expect((await call("/login", { origin }, key)).status).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });
  it("stores only a session digest, enforces expiry, origin and revocation", async () => {
    const { call, sqlite } = setup();
    const response = await call("/login", { origin }, key);
    expect(response.status).toBe(303);
    const set = response.headers.get("set-cookie") ?? "";
    expect(set).toContain("Secure; HttpOnly; SameSite=Lax");
    const cookie = set.split(";")[0];
    const row = sqlite.prepare("select * from lab_sessions").get();
    expect(row?.hash).not.toBe(cookie.split("=")[1]);
    expect(await (await call("/", { cookie })).text()).toBe("dashboard");
    expect((await call("/settings", { cookie }, "data")).status).toBe(403);
    expect((await call("/logout", { cookie, origin }, "")).status).toBe(303);
    expect((await call("/api/private", { cookie })).status).toBe(401);
    const again = await call("/login", { origin }, key);
    sqlite.exec("UPDATE lab_sessions SET expires=0");
    expect(
      (await call("/", { cookie: again.headers.get("set-cookie") ?? "" }))
        .status,
    ).toBe(401);
  });
  it("keeps agent and dashboard credentials separate", async () => {
    const { call } = setup();
    const headers = { authorization: "Bearer " + "b".repeat(64) };
    expect((await call("/mcp", headers)).status).toBe(200);
    expect((await call("/aso/mcp", headers)).status).toBe(200);
    expect((await call("/api/private", headers)).status).toBe(401);
    expect(
      (await call("/mcp", { authorization: "Bearer " + key })).status,
    ).toBe(401);
  });
  it("limits unsuccessful attempts before checking the key", async () => {
    const { call } = setup();
    for (let i = 0; i < 8; i++)
      expect((await call("/login", { origin }, "bad")).status).toBe(401);
    expect((await call("/login", { origin }, key)).status).toBe(429);
  });
});
