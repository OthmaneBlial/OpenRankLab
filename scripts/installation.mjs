import { randomBytes, createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";

export const directory = ".openranklab";
export const stateFile = directory + "/installation.json";
export const state = existsSync(stateFile)
  ? JSON.parse(readFileSync(stateFile, "utf8"))
  : null;
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");

export function saveState(next) {
  mkdirSync(directory, { mode: 0o700, recursive: true });
  writeFileSync(stateFile + ".new", JSON.stringify(next, null, 2) + "\n", {
    mode: 0o600,
  });
  renameSync(stateFile + ".new", stateFile);
}

export function readKey(name, create = false) {
  const service = "openranklab-" + name;
  if (process.platform === "darwin") {
    const read = () =>
      spawnSync(
        "security",
        ["find-generic-password", "-a", "openranklab", "-s", service, "-w"],
        { encoding: "utf8" },
      );
    let found = read();
    if (found.status === 44 && create) {
      // Feed stdin so the secret is never a command-line argument.
      const secret = randomBytes(32).toString("hex");
      spawnSync("security", ["-i"], {
        input: `add-generic-password -a openranklab -s ${service} -w ${secret}\n`,
      });
      found = read();
      if (found.stdout.trim() !== secret)
        throw Error("Could not verify the new Keychain item: " + service);
    }
    if (found.status !== 0 || !/^[a-f0-9]{64}$/.test(found.stdout.trim()))
      throw Error("Restore the missing Keychain item: " + service);
    return found.stdout.trim();
  }
  const file = directory + "/" + service;
  if (create && !existsSync(file))
    writeFileSync(file, randomBytes(32).toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
  const value = readFileSync(file, "utf8").trim();
  if (!/^[a-f0-9]{64}$/.test(value))
    throw Error("Restore the original " + file);
  return value;
}

export function keys(create = false) {
  return {
    OWNER_DIGEST: digest(readKey("owner", create)),
    MCP_DIGEST: digest(readKey("mcp", create)),
    BETTER_AUTH_SECRET: readKey("encryption", create),
    CRAWLER_ACCESS_SECRET: readKey("crawler", create),
  };
}

if (process.argv[1]?.endsWith("/installation.mjs")) {
  const name = process.argv[2] || "owner";
  if (!["mcp", "owner"].includes(name) || !state)
    throw Error("Run setup:cloudflare first. Choose owner or mcp.");
  if (process.platform === "darwin") {
    execFileSync("pbcopy", { input: readKey(name) });
    console.log(
      "Copied the " +
        name +
        " key to your clipboard. Clear the clipboard after use.",
    );
  } else
    console.log(
      "Open the private file " +
        directory +
        "/openranklab-" +
        name +
        " in your password manager.",
    );
}
