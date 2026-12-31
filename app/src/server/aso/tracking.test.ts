import { expect, it, vi, afterEach } from "vitest";
import { z } from "zod";
import { labDatabase } from "../../../tests/fixtures/lab-database";
import { tracker } from "./tracking.mjs";
import { storeText } from "../../../vendor/store";
import { appId, checkId } from "./validation.mjs";
import scriptData from "../../../vendor/play/utils/scriptData";
import { rankOf } from "./aso.mjs";

const tracked = z.object({ id: z.number() });
const listed = z.array(
  tracked.extend({
    keywords: z.array(z.looseObject({ history: z.array(z.unknown()) })),
  }),
);
vi.mock("./aso.mjs", () => ({
  getApp: (_store: string, id: string) => ({ id, title: "Test" }),
  rankOf: vi.fn(async () => 1),
  langFor: () => "en",
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("persists country-specific apps, daily samples, manual history and selection", async () => {
  const { DB, sqlite } = labDatabase();
  const t = tracker(DB);
  const a = tracked.parse(
    await t.trackApp("android", "com.example.app", "us", undefined),
  );
  await t.trackApp("android", "com.example.app", "gb", undefined);
  await t.trackApp("android", "com.example.app", "us", undefined);
  await t.addKeywords(a.id, [" News ", "news", "social"]);
  await t.dailyChecks();
  await t.dailyChecks();
  expect(rankOf).toHaveBeenCalledTimes(2);
  vi.mocked(rankOf).mockResolvedValueOnce(4);
  await t.checkRanks(a.id, ["news"]);
  const apps = listed.parse(await tracker(DB).listTracked());
  expect(apps).toHaveLength(2);
  expect(apps.find((x) => x.id === a.id)?.keywords).toMatchObject([
    {
      keyword: "news",
      rank: 4,
      previous: 1,
      history: [{ rank: 1 }, { rank: 4 }],
    },
    { keyword: "social", rank: 1, previous: null },
  ]);
  sqlite.prepare("UPDATE lab_workspace SET selected_app=?").run(a.id);
  await t.removeKeyword(a.id, "social");
  expect(await t.untrackApp(a.id)).toBe(true);
  expect(sqlite.prepare("SELECT count(*) n FROM aso_ranks").get()?.n).toBe(0);
  expect(
    sqlite.prepare("SELECT selected_app FROM lab_workspace").get()
      ?.selected_app,
  ).toBeNull();
});
it("never records a failed request as an unranked app", async () => {
  const { DB } = labDatabase();
  const t = tracker(DB);
  const a = tracked.parse(
    await t.trackApp("ios", "284882215", "us", undefined),
  );
  await t.addKeywords(a.id, ["social"]);
  vi.mocked(rankOf).mockRejectedValueOnce(new Error("provider internals"));
  const report = await t.checkRanks(a.id, undefined);
  expect(report.results[0].error).not.toContain("provider internals");
  expect(
    listed.parse(await t.listTracked())[0].keywords[0].history,
  ).toHaveLength(0);
});
it("validates listing identifiers and every public store redirect", async () => {
  expect(appId.safeParse("com.example.app").success).toBe(true);
  expect(appId.safeParse("../other").success).toBe(false);
  expect(() => checkId("ios", "com.example.app")).toThrow();
  const fetcher = vi.fn(async () => Response.redirect("https://example.com/"));
  vi.stubGlobal("fetch", fetcher);
  await expect(storeText("https://itunes.apple.com/lookup")).rejects.toThrow(
    "Untrusted",
  );
  await expect(storeText("http://play.google.com/")).rejects.toThrow(
    "Untrusted",
  );
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("only extracts service IDs from non-JSON store markup", () => {
  const markup =
    "; var AF_dataServiceRequests = {'ds:4':{id:'request_1', request:()=>{throw 0}}}; var AF_initDataChunkQueue";
  expect(scriptData.parseServiceRequests(markup)).toEqual({
    "ds:4": { id: "request_1" },
  });
});
