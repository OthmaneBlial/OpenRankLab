import { z } from "zod";

type Metadata = Record<string, string>;
type Entry = { key: string; customMetadata?: Metadata };
export type ObjectStore = {
  get(
    key: string,
  ): Promise<{
    body: BodyInit;
    text(): Promise<string>;
    customMetadata?: Metadata;
  } | null>;
  put(
    key: string,
    body: string,
    options: {
      customMetadata?: Metadata;
      httpMetadata?: { contentType: string };
    },
  ): Promise<unknown>;
  delete(keys: string[]): Promise<void>;
  list(options: {
    prefix: string;
    cursor?: string;
    limit?: number;
    include?: "customMetadata"[];
  }): Promise<
    | { objects: Entry[]; truncated: false }
    | { objects: Entry[]; truncated: true; cursor: string }
  >;
};
const metadata = z.record(z.string(), z.string());
const chunk = 1_000_000;

export function objectStore({
  DB,
  R2,
}: {
  DB: D1Database;
  R2?: R2Bucket;
}): ObjectStore {
  if (R2) return R2;
  return {
    async get(key) {
      const { results } = await DB.prepare(
        "SELECT body,metadata FROM lab_objects WHERE key=? ORDER BY part",
      )
        .bind(key)
        .all<{ body: number[]; metadata: string }>();
      if (!results.length) return null;
      const body = new Blob(results.map((row) => new Uint8Array(row.body)));
      return {
        body,
        text: () => body.text(),
        customMetadata: metadata.parse(JSON.parse(results[0].metadata)),
      };
    },
    async put(key, body, options) {
      const data = new TextEncoder().encode(body);
      const replace = [
        DB.prepare("DELETE FROM lab_objects WHERE key=?").bind(key),
      ];
      const insert = DB.prepare(
        "INSERT INTO lab_objects (key,part,body,metadata) VALUES(?,?,?,?)",
      );
      for (let offset = 0; offset < Math.max(1, data.length); offset += chunk) {
        replace.push(
          insert.bind(
            key,
            offset / chunk,
            data.slice(offset, offset + chunk).buffer,
            JSON.stringify(options.customMetadata ?? {}),
          ),
        );
      }
      // Never expose a mixture of versions, including when a write fails.
      // oxlint-disable-next-line openseo/no-direct-batch -- this storage adapter uses D1 atomic batches directly
      await DB.batch(replace);
    },
    async delete(keys) {
      if (keys.length)
        await DB.prepare(
          "DELETE FROM lab_objects WHERE key IN (SELECT value FROM json_each(?))",
        )
          .bind(JSON.stringify(keys))
          .run();
    },
    async list({ prefix, cursor = "", limit = 500 }) {
      const { results } = await DB.prepare(
        "SELECT key, metadata FROM lab_objects WHERE part=0 AND key>=? AND key>? AND substr(key,1,length(?))=? ORDER BY key LIMIT ?",
      )
        .bind(prefix, cursor, prefix, prefix, limit + 1)
        .all<{ key: string; metadata: string }>();
      const objects = results
        .slice(0, limit)
        .map((row) => ({
          key: row.key,
          customMetadata: metadata.parse(JSON.parse(row.metadata)),
        }));
      return results.length > limit
        ? { objects, truncated: true, cursor: objects[objects.length - 1].key }
        : { objects, truncated: false };
    },
  };
}
