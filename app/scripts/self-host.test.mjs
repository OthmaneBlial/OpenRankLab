import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createSettings } from "./self-host.mjs";
import { containerBindings } from "./celld/runtime/configure.mjs";

test("local and container installs use different private keys and no default accounts", () => {
  const local = createSettings("local");
  const { access, bindings } = createSettings("docker");
  const runtime = containerBindings({
    ...bindings,
    AUTH_MODE: "password",
    ...access,
  });
  assert.equal(
    runtime.OWNER_DIGEST,
    createHash("sha256").update(access.OWNER_KEY).digest("hex"),
  );
  assert.equal(
    runtime.MCP_DIGEST,
    createHash("sha256").update(access.MCP_KEY).digest("hex"),
  );
  assert.notEqual(
    local.bindings.BETTER_AUTH_SECRET,
    runtime.BETTER_AUTH_SECRET,
  );
  assert.equal(runtime.AUTH_MODE, "local_noauth");
  for (const value of [...Object.values(access), bindings.STORAGE_SECRET_KEY])
    assert.equal(JSON.stringify(runtime).includes(value), false);
  assert.throws(() => containerBindings({ ...bindings, OWNER_DIGEST: "" }));
  assert.throws(() =>
    containerBindings({ ...bindings, MCP_DIGEST: bindings.OWNER_DIGEST }),
  );
  assert.throws(() =>
    containerBindings({ ...bindings, BETTER_AUTH_URL: "http://example.com" }),
  );
  assert.throws(() =>
    containerBindings({
      ...bindings,
      BETTER_AUTH_URL: "https://example.com/path",
    }),
  );
  assert.equal(
    containerBindings({ ...bindings, BETTER_AUTH_URL: "https://example.com/" })
      .BETTER_AUTH_URL,
    "https://example.com",
  );
});
