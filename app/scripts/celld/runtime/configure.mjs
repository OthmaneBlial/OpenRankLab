import { chmod, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export function containerBindings(env) {
  const url = new URL(env.BETTER_AUTH_URL);
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && url.hostname === "localhost")
  )
    throw Error("BETTER_AUTH_URL must use HTTPS, except on localhost");
  if (
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw Error("BETTER_AUTH_URL must be an origin");
  const values = {
    AUTH_MODE: "local_noauth", // The dashboard and MCP owner guards always run first.
    BETTER_AUTH_URL: url.origin,
    CRAWL_GATEWAY_URL: "http://127.0.0.1:8090",
    DATABASE_PROVIDER: "d1",
    OPENSEO_TELEMETRY_DISABLED: "true",
    DO_NOT_TRACK: "1",
  };
  const used = new Set();
  for (const name of [
    "OWNER_DIGEST",
    "MCP_DIGEST",
    "BETTER_AUTH_SECRET",
    "CRAWLER_ACCESS_SECRET",
    "CRAWL_GATEWAY_SECRET",
    "OPENSEO_OPERATOR_SECRET",
  ]) {
    const value = env[name];
    if (!/^[a-f0-9]{64}$/.test(value ?? "") || used.has(value))
      throw Error(
        "Set a distinct value for " + name + " using npm run setup:docker.",
      );
    values[name] = value;
    used.add(value);
  }
  return values;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const vars = containerBindings(process.env);
  await mkdir("/config/app", { recursive: true, mode: 0o700 });
  await cp("/opt/openranklab", "/config/app", { recursive: true });
  const path = "/config/app/wrangler.json";
  const config = JSON.parse(await readFile(path, "utf8"));
  config.vars = vars;
  await chmod(path, 0o600);
  await writeFile(path, JSON.stringify(config));
  console.log("OpenRankLab private runtime configuration prepared.");
}
