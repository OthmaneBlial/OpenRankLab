import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";

export function labDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  for (const name of [
    "0085_openranklab",
    "0086_login_limits",
    "0087_integration_checks",
  ]) {
    sqlite.exec(readFileSync("drizzle/sqlite/" + name + ".sql", "utf-8"));
  }
  function prepare(sql: string, values: SQLInputValue[] = []) {
    const statement = sqlite.prepare(sql);
    return {
      bind: (...args: SQLInputValue[]) =>
        prepare(
          sql,
          args.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x)),
        ),
      run: () => ({ meta: statement.run(...values) }),
      all: () => ({ results: statement.all(...values) }),
      first: (field?: string) => {
        const row = statement.get(...values);
        return (field ? row?.[field] : row) ?? null;
      },
    };
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- SQLite implements the subset of D1 used in these unit tests
  const DB = {
    prepare,
    batch: (entries: ReturnType<typeof prepare>[]) =>
      entries.map((e) => e.run()),
  } as unknown as D1Database;
  return { sqlite, DB };
}
