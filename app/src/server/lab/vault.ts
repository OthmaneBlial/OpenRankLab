import { AsyncLocalStorage } from "node:async_hooks";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { z } from "zod";
import { type Provider, providerIds, providers } from "@/shared/lab";

type Values = Record<string, string>;
type Saved = { values: Values; revision: number };
type Bindings = { DB: D1Database; BETTER_AUTH_SECRET?: string };
const cache = new AsyncLocalStorage<Map<Provider, Promise<Saved>>>();
export const withSettings = <T>(fn: () => T) => cache.run(new Map(), fn);
const providerFields = new Map(
  providerIds.flatMap((id) =>
    Object.keys(providers[id].fields).map((name) => [name, id] as const),
  ),
);
export function providerFor(name: string) {
  return providerFields.get(name);
}
function secret(env: Bindings) {
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32)
    throw Error("Missing encryption key");
  return env.BETTER_AUTH_SECRET;
}
export async function savedSettings(
  env: Bindings,
  id: Provider,
): Promise<Saved> {
  const pending = cache.getStore()?.get(id);
  if (pending) return pending;
  async function load() {
    const row = await env.DB.prepare(
      "SELECT value,updated FROM lab_settings WHERE name=?",
    )
      .bind(id)
      .first<{ value: string; updated: number }>();
    if (!row) return { values: {}, revision: 0 };
    const raw = await symmetricDecrypt({ key: secret(env), data: row.value });
    const saved = z
      .object({ id: z.literal(id), values: z.record(z.string(), z.string()) })
      .parse(JSON.parse(raw));
    return { values: saved.values, revision: row.updated };
  }
  const promise = load();
  cache.getStore()?.set(id, promise);
  return promise;
}
export async function updateSettings(
  env: Bindings,
  id: Provider,
  values: Values | null,
  revision: number,
) {
  let query;
  if (values) {
    const data = await symmetricEncrypt({
      key: secret(env),
      data: JSON.stringify({ id, values }),
    });
    query =
      revision === 0
        ? env.DB.prepare(
            "INSERT OR IGNORE INTO lab_settings (name,value,updated) VALUES(?,?,?)",
          ).bind(id, data, Date.now())
        : env.DB.prepare(
            "UPDATE lab_settings SET value=?,updated=?,verified_at=NULL WHERE name=? AND updated=?",
          ).bind(data, Math.max(revision + 1, Date.now()), id, revision);
  } else {
    query = env.DB.prepare(
      "DELETE FROM lab_settings WHERE name=? AND updated=?",
    ).bind(id, revision);
  }
  const result = await query.run();
  cache.getStore()?.delete(id);
  return result.meta.changes === 1;
}
