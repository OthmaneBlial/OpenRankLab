import { randomBytes, createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const random = () => randomBytes(32).toString("hex");
const hash = (value) => createHash("sha256").update(value).digest("hex");

export function createSettings(target) {
  if (!["docker", "local"].includes(target))
    throw Error("Choose docker or local.");
  const access = { OWNER_KEY: random(), MCP_KEY: random() };
  const bindings = {
    BETTER_AUTH_URL: "http://localhost:3001",
    OWNER_DIGEST: hash(access.OWNER_KEY),
    MCP_DIGEST: hash(access.MCP_KEY),
    BETTER_AUTH_SECRET: random(),
    CRAWLER_ACCESS_SECRET: random(),
  };
  if (target === "docker") {
    Object.assign(bindings, {
      OPENSEO_OPERATOR_SECRET: random(),
      CRAWL_GATEWAY_SECRET: random(),
      STORAGE_ACCESS_KEY: random().slice(0, 20),
      STORAGE_SECRET_KEY: random().slice(0, 40),
    });
  }
  return { access, bindings };
}

const save = (path, values) =>
  writeFileSync(
    path,
    Object.entries(values)
      .map(([name, value]) => name + "=" + value + "\n")
      .join(""),
    { mode: 0o600, flag: "wx" },
  );

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const target = process.argv[2];
  const { access, bindings } = createSettings(target);
  const credentials = "app/.local/" + target + "-access.env";
  const config = target === "docker" ? ".env" : "app/.dev.vars";
  if (existsSync(config) || existsSync(credentials)) {
    throw Error(
      "Setup stopped to preserve existing files. Restore the matching configuration and keys from backup.",
    );
  }
  mkdirSync("app/.local", { recursive: true, mode: 0o700 });
  save(credentials, access);
  save(config, bindings);
  console.log(
    "Back up both " +
      config +
      " and " +
      credentials +
      " privately. Open the access file in a password manager for the owner and MCP keys.",
  );
}
