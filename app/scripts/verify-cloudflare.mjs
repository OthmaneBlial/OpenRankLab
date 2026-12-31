import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { digest, keys, readKey, state } from "./installation.mjs";

const origin = state?.origin;
if (
  !/^https:\/\/openranklab\.[a-z0-9-]+\.workers\.dev$/.test(origin ?? "") ||
  state.fingerprint !== digest(JSON.stringify(keys()))
) {
  throw Error(
    "Restore the private Cloudflare installation and keys before testing.",
  );
}
if (process.env.DEBUG || process.env.PWDEBUG) {
  throw Error("Turn off browser debugging to keep access keys out of logs.");
}

const browser = await chromium.launch({
  channel: process.env.OPENRANKLAB_BROWSER || "chrome",
});
const context = await browser.newContext({ baseURL: origin });
const { request } = context;
const noRedirect = { maxRedirects: 0 };
let step = "private routes";

async function checkMcp(path, tool) {
  const headers = {
    Authorization: "Bearer " + readKey("mcp"),
    Accept: "application/json, text/event-stream",
  };
  let id = 0;
  async function rpc(method, params = {}) {
    const notification = method === "notifications/initialized";
    const response = await request.post(path, {
      ...noRedirect,
      headers,
      data: {
        jsonrpc: "2.0",
        ...(!notification && { id: ++id }),
        method,
        params,
      },
    });
    assert.ok(response.ok());
    const session = response.headers()["mcp-session-id"];
    if (session) headers["Mcp-Session-Id"] = session;
    if (notification) return;
    const raw = await response.text();
    const json = JSON.parse(
      raw
        .split("\n")
        .find((l) => l.startsWith("data:"))
        ?.slice(5) ?? raw,
    );
    assert.ok(!json.error && json.result && !json.result.isError);
    return json.result;
  }
  const hello = await rpc("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "OpenRankLab verification", version: "1" },
  });
  assert.equal(
    hello.serverInfo.name,
    path === "/mcp" ? "openranklab-seo" : "openranklab-aso",
  );
  if (path === "/mcp") assert.match(hello.instructions, /Treg/);
  await rpc("notifications/initialized");
  const { tools } = await rpc("tools/list");
  assert.ok(tools.some((t) => t.name === tool));
  assert.ok(!/dataforseo\.com/i.test(JSON.stringify(tools)));
  await rpc("tools/call", { name: tool, arguments: {} });
}

async function verify() {
  assert.equal((await request.get("/api/health", noRedirect)).status(), 200);
  for (const path of [
    "/",
    "/aso",
    "/api/lab",
    "/api/aso/tracked",
    "/api/auth/sign-up/email",
    "/api/gsc/oauth/callback",
    "/api/ga4/oauth/callback",
    "/mcp",
    "/aso/mcp",
  ]) {
    assert.equal((await request.get(path, noRedirect)).status(), 401, path);
  }
  const redirect = await request.get("/", {
    ...noRedirect,
    headers: { Accept: "text/html" },
  });
  assert.equal(redirect.status(), 303);
  assert.equal(redirect.headers().location, "/login");
  assert.equal(
    (
      await request.post("/login", {
        ...noRedirect,
        headers: { Origin: "https://example.com" },
      })
    ).status(),
    403,
  );
  step = "owner sign-in";
  const login = await request.post("/login", {
    ...noRedirect,
    headers: { Origin: origin },
    form: { key: readKey("owner") },
  });
  assert.equal(login.status(), 303);
  const cookie = (await context.cookies()).find(
    (c) => c.name === "__Host-ranklab",
  );
  assert.ok(cookie?.secure && cookie.httpOnly && cookie.sameSite === "Lax");
  const status = await request.get("/api/lab", noRedirect);
  assert.equal(status.status(), 200);
  assert.ok(status.headers()["cache-control"]?.includes("no-store"));
  const body = await status.text();
  assert.ok(JSON.parse(body).origin === origin);
  assert.ok(
    !/CLIENT_SECRET|TREG_API_TOKEN|refresh_token|access_token/.test(body),
  );
  assert.equal(
    (
      await request.post("/api/lab/workspace", {
        ...noRedirect,
        headers: { Origin: "https://example.com" },
        data: { mode: "aso" },
      })
    ).status(),
    403,
  );
  assert.equal(
    (
      await request.post("/api/auth/sign-up/email", {
        ...noRedirect,
        headers: { Origin: origin },
      })
    ).status(),
    404,
  );
  step = "OAuth callback rejection";
  for (const name of ["gsc", "ga4"]) {
    const response = await request.get(
      "/api/" + name + "/oauth/callback?state=invalid",
      noRedirect,
    );
    assert.ok([302, 303, 307].includes(response.status()));
    const next = new URL(response.headers().location, origin);
    assert.ok(next.origin === origin && next.pathname === "/auth-error");
  }
  step = "MCP authentication and read operations";
  await checkMcp("/mcp", "list_projects");
  await checkMcp("/aso/mcp", "list_tracked_apps");
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", () => errors.push("script"));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console");
  });
  page.on("response", (r) => {
    if (r.url().startsWith(origin + "/") && r.status() >= 400)
      errors.push(r.status());
  });
  await page.addInitScript(() => {
    // Test the copy handler without replacing the user's clipboard.
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copiedForTest = text;
        },
      },
    });
  });
  page.setDefaultTimeout(15000);
  step = "Google recovery link";
  await page.goto("/auth-error?error=state_mismatch");
  await page.getByRole("link", { name: "Check Google Cloud settings" }).click();
  await page.waitForURL(
    (url) =>
      url.origin === origin &&
      url.pathname === "/integrations" &&
      url.searchParams.get("setup") === "google",
  );
  for (const [mode, field] of [
    ["Website SEO", "Website URL"],
    ["Mobile App ASO", "Store URL or app ID"],
  ]) {
    step = mode + " setup wizard";
    await page.goto("/welcome");
    await page.getByRole("button", { name: mode }).click();
    await page.getByRole("button", { name: "Get started" }).click();
    const input = page.getByLabel(field);
    await input.waitFor();
    if (mode === "Mobile App ASO") {
      for (const [store, id] of [
        ["iOS", "284882215"],
        ["Android", "com.facebook.katana"],
      ]) {
        await page.getByRole("button", { name: store, exact: true }).click();
        assert.equal(await input.inputValue(), id);
      }
    }
  }
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of [
      "google",
      "treg",
      "gsc",
      "ga4",
      "cloro",
      "maps",
      "openrouter",
      "context",
    ]) {
      step = name + " guide at " + width + "px";
      await page.goto("/integrations?setup=" + name, {
        waitUntil: "domcontentloaded",
      });
      await page.locator(".lab-ai").first().waitFor();
      if (name === "treg") {
        await page
          .locator('a[href="https://treg.to/app#orgs/billing"]')
          .first()
          .waitFor();
        await page
          .locator('a[href="https://treg.to/app#orgs/keys"]')
          .first()
          .waitFor();
      }
      const guide = page.locator("details.lab-guide");
      if (await guide.count()) {
        if (!(await guide.evaluate((g) => g.open)))
          await guide.locator("summary").click();
        const steps = guide.locator(".lab-track button");
        for (const button of await steps.all()) {
          await button.click();
          assert.equal(await button.getAttribute("aria-current"), "step");
        }
      }
      await page.locator(".lab-ai").first().click();
      await page.getByRole("button", { name: "Copy setup prompt" }).click();
      await page.waitForFunction(
        () =>
          window.copiedForTest &&
          window.copiedForTest ===
            document.querySelector(".lab-prompt textarea")?.value,
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
    }
  }
  assert.equal(errors.length, 0);
  step = "session revocation";
  const result = await request.post("/logout", {
    ...noRedirect,
    headers: { Origin: origin },
  });
  assert.equal(result.status(), 303);
  assert.equal(
    (
      await request.get("/api/lab", {
        ...noRedirect,
        headers: { Cookie: cookie.name + "=" + cookie.value },
      })
    ).status(),
    401,
  );
  console.log(
    "Verified private routes, owner sign-in and logout, OAuth rejection and recovery, both onboarding paths, both MCP endpoints and eight integration guides on desktop and mobile.",
  );
}
try {
  await verify();
} catch {
  // Browser errors can contain private URLs, headers, form contents or account details.
  console.error(
    "Verification failed during " +
      step +
      ". Check this step in your private dashboard.",
  );
  process.exitCode = 1;
  await request
    .post("/logout", { ...noRedirect, headers: { Origin: origin } })
    .catch(() => {});
} finally {
  try {
    await request.dispose();
    await context.close();
  } finally {
    await browser.close();
  }
}
