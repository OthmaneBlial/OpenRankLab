import { AsyncLocalStorage } from "node:async_hooks";
import { Buffer } from "node:buffer";

const scopes = new AsyncLocalStorage();
export function withStores(origin, ctx, fn) {
  return scopes.run(
    { active: 0, queue: [], tasks: new Map(), ctx, origin },
    fn,
  );
}

// Workerd cannot share pending fetches between requests. Cache only completed
// public records under an opaque key; tracked apps and rank history live in D1.
export function cached(key, fn, ttl = 6 * 3600e3) {
  const scope = scopes.getStore();
  if (!scope) return fn();
  if (scope.tasks.has(key)) return scope.tasks.get(key);
  const task = load(scope, key, fn, ttl).catch((error) => {
    scope.tasks.delete(key);
    throw error;
  });
  scope.tasks.set(key, task);
  return task;
}

async function load(scope, key, fn, ttl) {
  const cache = globalThis.caches?.default;
  let cacheKey;
  if (cache) {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(key),
    );
    cacheKey = new URL(
      "/_storecache/v1/" + Buffer.from(hash).toString("hex"),
      scope.origin,
    ).toString();
    const hit = await cache.match(cacheKey).catch(() => null);
    if (hit) return hit.json();
  }
  if (scope.active >= 4)
    await new Promise((resolve) => scope.queue.push(resolve));
  scope.active++;
  try {
    const value = await fn();
    if (cache && cacheKey) {
      const response = Response.json(value, {
        headers: {
          "Cache-Control": `public,max-age=${Math.floor(ttl / 1000)}`,
        },
      });
      scope.ctx.waitUntil(cache.put(cacheKey, response).catch(() => {}));
    }
    return value;
  } finally {
    scope.active--;
    scope.queue.shift()?.();
  }
}
