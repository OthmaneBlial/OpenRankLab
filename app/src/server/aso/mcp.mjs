// Streamable HTTP endpoint for OpenRankLab mobile tools.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import * as aso from "./aso.mjs";
import {
  store,
  country,
  lang,
  appId,
  term,
  developer,
  safeError,
  checkId,
  trackedId,
} from "./validation.mjs";

function build(tr) {
  const s = new McpServer(
    { name: "openranklab-aso", version: "1.0.0" },
    {
      instructions:
        "OpenRankLab ASO tool for Google Play and App Store. All data is free public store data. " +
        "popularity/difficulty/opportunity are 0-100 estimates (autocomplete + top-10 competition), not real search volumes.",
    },
  );
  const tool = (name, description, inputSchema, fn) =>
    s.registerTool(name, { description, inputSchema }, async (args) => {
      try {
        if (args.appId) checkId(args.store, args.appId);
        return {
          content: [
            { type: "text", text: JSON.stringify(await fn(args), null, 1) },
          ],
        };
      } catch (e) {
        return {
          isError: true,
          content: [{ type: "text", text: safeError(e)[1] }],
        };
      }
    });

  tool(
    "research_keywords",
    "Keyword ideas for a seed from store autocomplete, each with popularity, difficulty and opportunity (0-100), sorted by opportunity.",
    {
      store,
      seed: term,
      country,
      lang,
      limit: z.number().int().min(1).max(30).default(15),
    },
    (a) => aso.researchKeywords(a.store, a.seed, a.country, a.lang, a.limit),
  );
  tool(
    "get_keyword_metrics",
    "Popularity, difficulty, opportunity and the top 10 apps for one or more keywords.",
    { store, keywords: z.array(term).min(1).max(20), country, lang },
    async (a) =>
      Promise.all(
        a.keywords.map((k) =>
          aso.keywordMetrics(a.store, k, a.country, a.lang),
        ),
      ),
  );
  tool(
    "search_store",
    "Search a store like a user would; returns apps in ranking order.",
    {
      store,
      term,
      country,
      lang,
      num: z.number().int().min(1).max(100).default(20),
    },
    (a) => aso.searchStore(a.store, a.term, a.country, a.lang, a.num),
  );
  tool(
    "get_app",
    "Full public listing of an app: title, subtitle/short description, description, rating, installs.",
    { store, appId, country, lang },
    (a) => aso.getApp(a.store, a.appId, a.country, a.lang),
  );
  tool(
    "list_developer_apps",
    "Apps of a developer: Google Play developer name or App Store artist id.",
    { store, developer, country, lang },
    (a) => aso.developerApps(a.store, a.developer, a.country, a.lang),
  );
  tool(
    "find_competitors",
    "Competing apps for an app plus words competitors use in title/subtitle that this app does not (keyword gaps).",
    { store, appId, country, lang },
    (a) => aso.competitors(a.store, a.appId, a.country, a.lang),
  );
  tool(
    "get_reviews",
    "Latest public reviews of an app (up to 150 on Google Play, 100 on the App Store) plus the words shared by negative (1-3 stars) and positive (4-5 stars) reviews.",
    { store, appId, country, lang },
    (a) => aso.getReviews(a.store, a.appId, a.country, a.lang),
  );
  tool(
    "get_top_charts",
    "Up to 100 apps from a public store chart, optionally in one category.",
    {
      store,
      chart: z.enum(Object.keys(aso.CHARTS)).default("free"),
      category: z.enum(Object.keys(aso.CATEGORIES)).optional(),
      country,
      lang,
    },
    (a) => aso.topCharts(a.store, a.chart, a.category, a.country, a.lang),
  );
  tool(
    "analyze_listing",
    "Audit an app listing against target keywords: field lengths, keyword placement and density, advice, title/subtitle ideas.",
    {
      store,
      appId,
      keywords: z.array(term).max(50).default([]),
      country,
      lang,
    },
    (a) => aso.analyzeListing(a.store, a.appId, a.keywords, a.country, a.lang),
  );
  tool(
    "get_rank",
    "Current rank of an app for keywords, live from the store. null = not in the results checked (up to 30 on Google Play, up to 200 on the App Store. Storefront pages can return fewer).",
    { store, appId, keywords: z.array(term).min(1).max(20), country, lang },
    async (a) =>
      Promise.all(
        a.keywords.map(async (k) => ({
          keyword: k,
          rank: await aso.rankOf(a.store, a.appId, k, a.country, a.lang),
        })),
      ),
  );
  tool(
    "list_tracked_apps",
    'Tracked apps with their keywords, latest rank, previous rank and history. Use the numeric "id" in other tracking tools.',
    {},
    () => tr.listTracked(),
  );
  tool(
    "track_app",
    "Start tracking an app in a store country.",
    { store, appId, country, lang },
    (a) => tr.trackApp(a.store, a.appId, a.country, a.lang),
  );
  tool(
    "add_tracked_keywords",
    "Add keywords to a tracked app.",
    { id: trackedId, keywords: z.array(term).min(1).max(50) },
    (a) => tr.addKeywords(a.id, a.keywords),
  );
  tool(
    "remove_tracked_keyword",
    "Remove one keyword from a tracked app.",
    { id: trackedId, keyword: term },
    async (a) => ({ removed: await tr.removeKeyword(a.id, a.keyword) }),
  );
  tool(
    "run_rank_check",
    "Check and store ranks now for all keywords of a tracked app (also runs daily automatically).",
    { id: trackedId },
    (a) => tr.checkRanks(a.id),
  );
  return s;
}

export async function handleMcp(req, tr) {
  if (req.method !== "POST")
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const server = build(tr);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    await server.close();
  }
}
