import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { readdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { state, directory, keys, saveState, digest } from "./installation.mjs";

const mode = process.argv[2];
if (!["setup", "deploy", "migrate", "check", "backup"].includes(mode))
  throw Error("Choose setup, deploy, migrate, backup or check.");
if (!state && mode !== "setup")
  throw Error(
    "Run npm run setup:cloudflare first or restore the original .openranklab directory.",
  );
const wrangler = "node_modules/.bin/wrangler";
process.env.WRANGLER_SEND_METRICS = "false";
let token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) {
  try {
    token = JSON.parse(
      execFileSync(wrangler, ["auth", "token", "--json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    ).token;
  } catch {
    /* The actionable error below covers missing or expired sessions. */
  }
}
if (!token)
  throw Error("Run npm run login, or set CLOUDFLARE_API_TOKEN for this shell.");
const root = "https://api.cloudflare.com/client/v4/accounts";
async function request(path, body, missing = false) {
  const response = await fetch(root + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if (
    missing &&
    response.status === 404 &&
    result.errors?.some((e) => e.code === 10007)
  )
    return null;
  if (!response.ok || !result.success)
    throw Error(
      `Cloudflare request failed (${response.status}, ${result.errors?.[0]?.code}). Check login and resource permissions.`,
    );
  return result;
}
let account = process.env.CLOUDFLARE_ACCOUNT_ID || state?.account;
if (!account) {
  const accounts = (await request("")).result;
  if (accounts.length !== 1)
    throw Error("Choose one account by setting CLOUDFLARE_ACCOUNT_ID.");
  account = accounts[0].id;
}
if (!/^[a-f0-9]{32}$/.test(account) || (state && account !== state.account))
  throw Error("Account differs from this installation.");
process.env.CLOUDFLARE_ACCOUNT_ID = account;
const api = (path, body, missing) =>
  request("/" + account + path, body, missing).then((r) => r?.result);
async function list(path) {
  const rows = [];
  for (let page = 1; ; page++) {
    const response = await request(
      "/" + account + path + "?per_page=100&page=" + page,
    );
    rows.push(...response.result);
    if (page >= (response.result_info?.total_pages ?? 1)) return rows;
  }
}
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const main = read("wrangler.jsonc"),
  audit = read("wrangler.audit.jsonc");
const dbName = main.d1_databases[0].database_name;
const namespace = "openranklab-cache";
const [host, dbs, kvs, flows, ...scripts] = await Promise.all([
  api("/workers/subdomain"),
  api("/d1/database?name=" + dbName),
  list("/storage/kv/namespaces"),
  list("/workflows"),
  ...[main, audit].map((c) =>
    api("/workers/scripts/" + c.name + "/settings", undefined, true),
  ),
]);
if (!host.subdomain)
  throw Error("Enable a workers.dev subdomain for this account, then retry.");
const origin = "https://" + main.name + "." + host.subdomain + ".workers.dev";
if (state && origin !== state.origin)
  throw Error(
    "The workers.dev address changed. Verify the installation and Google redirect URIs.",
  );
const db = dbs.find((row) => row.name === dbName);
const cache = kvs.find((row) => row.title === namespace);
if (state?.db !== db?.uuid || state?.kv !== cache?.id)
  throw Error(
    "D1 or KV name conflict, or the original resource is missing. Refusing to adopt a different resource.",
  );
for (const [i, config] of [main, audit].entries()) {
  const script = scripts[i];
  if (
    script &&
    (!state ||
      !script.bindings.some(
        (b) => b.name === "INSTALLATION" && b.text === state.id,
      ))
  )
    throw Error("Worker name already in use: " + config.name);
  for (const w of config.workflows.filter((w) => !w.script_name)) {
    const found = flows.find((f) => f.name === w.name);
    if (found && (!script || found.script_name !== config.name))
      throw Error("Workflow name already in use: " + w.name);
  }
}
const installation = state ?? { id: randomUUID(), account, origin };
if (!state) saveState(installation);
const secret = keys(!installation.fingerprint && !scripts.some(Boolean) && !db);
const fingerprint = digest(JSON.stringify(secret));
if (installation.fingerprint && fingerprint !== installation.fingerprint)
  throw Error(
    "The deployment keys have changed. Restore the original installation keys.",
  );
if (!installation.fingerprint) {
  installation.fingerprint = fingerprint;
  saveState(installation);
}
if (!db || !cache) {
  if (mode !== "setup")
    throw Error("Finish setup:cloudflare before deploying.");
  if (!db) {
    installation.db = (await api("/d1/database", { name: dbName })).uuid;
    saveState(installation);
    console.log("Created " + dbName);
  }
  if (!cache) {
    installation.kv = (
      await api("/storage/kv/namespaces", { title: namespace })
    ).id;
    saveState(installation);
    console.log("Created " + namespace);
  }
}
for (const config of [main, audit]) {
  config.d1_databases[0].database_id = installation.db;
  config.kv_namespaces[0].id = installation.kv;
  Object.assign(config.vars, {
    INSTALLATION: installation.id,
    BETTER_AUTH_URL: origin,
  });
  writeFileSync(
    config === main ? "wrangler.instance.json" : "wrangler.instance-audit.json",
    JSON.stringify(config, null, 2) + "\n",
    { mode: 0o600 },
  );
}
console.log("Verified isolation for " + origin);
const run = (bin, args) =>
  execFileSync(bin, args, {
    stdio: "inherit",
    env: { ...process.env, CI: "true" },
  });
const remote = ["--remote", "--config", "wrangler.instance.json"];
if (mode === "setup")
  console.log(
    "Keep a backup of .openranklab and the four installation keys. Run npm run deploy next.",
  );
if (mode === "backup") {
  process.umask(0o077);
  const output = directory + "/backup-" + Date.now() + ".sql";
  // Wrangler prints a signed download URL. Never forward it to a terminal or CI.
  try {
    execFileSync(
      wrangler,
      ["d1", "export", "DB", ...remote, "--output", output],
      {
        stdio: "ignore",
        env: { ...process.env, CI: "true" },
      },
    );
  } catch {
    throw Error(
      "Database export failed. Check Wrangler permissions and disk space.",
    );
  }
  console.log("Private D1 export saved to app/" + output);
}
if (mode === "deploy") {
  process.env.OPENSEO_BUILD_ID = new Date().toISOString();
  run("pnpm", ["build"]);
  run("pnpm", ["types:check"]);
}
if (mode === "deploy" || mode === "migrate") {
  run(wrangler, ["d1", "migrations", "apply", "DB", ...remote]);
}
if (mode === "deploy") {
  for (const [index, build] of [
    [1, "openranklab_audit"],
    [0, "server"],
  ]) {
    const config = "dist/" + build + "/wrangler.json";
    const built = read(config);
    if (
      built.vars.INSTALLATION !== installation.id ||
      built.name !== [main.name, audit.name][index] ||
      built.d1_databases[0].database_id !== installation.db
    )
      throw Error("Unexpected build target.");
    const needed =
      index === 1
        ? {
            CRAWLER_ACCESS_SECRET: secret.CRAWLER_ACCESS_SECRET,
            BETTER_AUTH_SECRET: secret.BETTER_AUTH_SECRET,
          }
        : secret;
    const existing =
      scripts[index]?.bindings
        .filter((b) => b.type === "secret_text")
        .map((b) => b.name) ?? [];
    const args = ["deploy", "--config", config];
    const file = directory + "/secrets-" + randomUUID() + ".json";
    const first = !scripts[index];
    if (!first && !Object.keys(needed).every((k) => existing.includes(k)))
      throw Error(
        "A Worker secret is missing. Restore the original values before updating.",
      );
    if (first) {
      writeFileSync(file, JSON.stringify(needed), { mode: 0o600, flag: "wx" });
      args.push("--secrets-file", file);
    }
    try {
      run(wrangler, args);
    } finally {
      if (first) unlinkSync(file);
    }
  }
  await waitForDeployment();
  console.log(
    "Deployed " + origin + ". Run npm run access to get the owner key.",
  );
}
// Workers and their static assets can reach an edge a few seconds apart.
async function waitForDeployment() {
  const assets = readdirSync("dist/client/assets").filter((name) =>
    /^(index|welcome|integrations|DashboardPage)-[\w-]+\.js$/.test(name),
  );
  if (!assets.some((name) => name.startsWith("index-")))
    throw Error("Missing browser build.");
  async function check(path, status) {
    const asset = path.startsWith("/assets/");
    try {
      const r = await fetch(origin + path, {
        method: asset ? "HEAD" : "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
      });
      await r.body?.cancel();
      if (r.status !== status) return false;
      if (path === "/api/health")
        return (
          r.headers.get("x-openranklab-build") === process.env.OPENSEO_BUILD_ID
        );
      return !asset || r.headers.get("content-type")?.includes("javascript");
    } catch {
      return false;
    }
  }
  // An edge can alternate between two versions briefly during rollout.
  let consecutive = 0;
  for (let attempt = 0; attempt < 24; attempt++) {
    if (attempt) await delay(4000);
    const results = await Promise.all([
      check("/api/health", 200),
      check("/api/lab", 401),
      ...assets.map((name) => check("/assets/" + name, 200)),
    ]);
    consecutive = results.every(Boolean) ? consecutive + 1 : 0;
    if (consecutive >= 5) {
      console.log(
        "Verified the new Worker version, private API protection and current dashboard assets.",
      );
      return;
    }
  }
  throw Error(
    "Worker uploaded but the app is not ready. Check health, authentication and static assets before sharing the URL.",
  );
}
