import { expect, it } from "vitest";
import { labDatabase } from "../../tests/fixtures/lab-database";
import { objectStore } from "./objects";

it("round-trips split UTF-8 data, metadata, prefix paging and replacements", async () => {
  const store = objectStore(labDatabase());
  const text = "a".repeat(999999) + "🌐";
  await store.put("test/a", text, { customMetadata: { format: "csv" } });
  await store.put("test/b", "two", {});
  await store.put("other", "three", {});
  const result = await store.get("test/a");
  expect(await result?.text()).toBe(text);
  expect(result?.customMetadata?.format).toBe("csv");
  const page = await store.list({ prefix: "test/", limit: 1 });
  expect(page.truncated).toBe(true);
  if (!page.truncated) throw Error("Expected a second page.");
  const last = await store.list({ prefix: "test/", cursor: page.cursor });
  expect(last.objects.map((r) => r.key)).toEqual(["test/b"]);
  await store.put("test/a", "short", {});
  expect(await (await store.get("test/a"))?.text()).toBe("short");
  await store.delete(["test/a", "test/b"]);
  expect(await store.get("test/a")).toBeNull();
  expect(await (await store.get("other"))?.text()).toBe("three");
});
