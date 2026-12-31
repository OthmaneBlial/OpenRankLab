import { z } from "zod";
import { getTregBalanceUsd } from "../lib/provider-access";
import * as aso from "./aso.mjs";
import { withStores } from "./cache.mjs";
import { tracker } from "./tracking.mjs";
import {
  store,
  country,
  lang,
  term,
  trackedId,
  appId,
  developer,
  checkId,
  safeError,
} from "./validation.mjs";
import html from "../../client/aso/index.html?raw";
import css from "../../client/aso/app.css?raw";
import js from "../../client/aso/app.js?raw";

const market = { store, country, lang };
const listing = z.object({ ...market, id: appId });
const limit = z.coerce.number().int().min(1).max(30).default(15);
const seedInput = z.object({ ...market, seed: term, limit });
const keys = z.array(term).min(1).max(50);
const routes = {
  "GET /credits": [
    z.object({}),
    async () => ({ usd: await getTregBalanceUsd() }),
  ],
  "GET /search": [
    z.object({ ...market, term }),
    (q) => aso.keywordMetrics(q.store, q.term, q.country, q.lang),
  ],
  "GET /ideas": [
    seedInput,
    (q) => aso.keywordIdeas(q.store, q.seed, q.country, q.lang, q.limit),
  ],
  "GET /research": [
    seedInput,
    (q) => aso.researchKeywords(q.store, q.seed, q.country, q.lang, q.limit),
  ],
  "GET /app": [listing, (q) => aso.getApp(q.store, q.id, q.country, q.lang)],
  "GET /developer": [
    z.object({ ...market, dev: developer }),
    (q) => aso.developerApps(q.store, q.dev, q.country, q.lang),
  ],
  "GET /competitors": [
    listing,
    (q) => aso.competitors(q.store, q.id, q.country, q.lang),
  ],
  "GET /analyze": [
    listing.extend({ keywords: z.string().max(5000).default("") }),
    (q) =>
      aso.analyzeListing(
        q.store,
        q.id,
        z
          .array(term)
          .max(50)
          .parse(
            q.keywords
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        q.country,
        q.lang,
      ),
  ],
  "GET /reviews": [
    listing,
    (q) => aso.getReviews(q.store, q.id, q.country, q.lang),
  ],
  "GET /charts": [
    z.object({
      ...market,
      chart: z.enum(Object.keys(aso.CHARTS)).default("free"),
      category: z.enum(["", ...Object.keys(aso.CATEGORIES)]).default(""),
    }),
    (q) => aso.topCharts(q.store, q.chart, q.category, q.country, q.lang),
  ],
  "GET /categories": [
    z.object({}),
    () =>
      Object.entries(aso.CATEGORIES).map(([id, [label]]) => ({ id, label })),
  ],
  "GET /tracked": [z.object({}), (_, tr) => tr.listTracked()],
  "POST /tracked": [
    listing,
    (q, tr) => tr.trackApp(q.store, q.id, q.country, q.lang),
  ],
  "DELETE /tracked": [
    z.object({ id: trackedId }),
    async (q, tr) => ({ removed: await tr.untrackApp(q.id) }),
  ],
  "POST /keywords": [
    z.object({ id: trackedId, keywords: keys }),
    (q, tr) => tr.addKeywords(q.id, q.keywords),
  ],
  "DELETE /keywords": [
    z.object({ id: trackedId, keyword: term }),
    async (q, tr) => ({ removed: await tr.removeKeyword(q.id, q.keyword) }),
  ],
  "POST /check": [
    z.object({ id: trackedId, keywords: keys.optional() }),
    (q, tr) => tr.checkRanks(q.id, q.keywords),
  ],
};

const files = {
  "/aso": [html, "text/html"],
  "/aso/app.css": [css, "text/css"],
  "/aso/app.js": [js, "text/javascript"],
};
const policy =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: https://*.googleusercontent.com https://*.ggpht.com https://*.mzstatic.com; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
export async function asoApi(request, env, ctx) {
  const { pathname, origin, searchParams } = new URL(request.url);
  if (files[pathname] && request.method === "GET") {
    const [content, type] = files[pathname];
    return new Response(content, {
      headers: {
        "Content-Type": type + "; charset=utf-8",
        "Content-Security-Policy": policy,
      },
    });
  }
  const tr = tracker(env.DB);
  return withStores(origin, ctx, async () => {
    if (pathname === "/aso/mcp") {
      const { handleMcp } = await import("./mcp.mjs");
      return handleMcp(request, tr);
    }
    const route =
      routes[request.method + " " + pathname.slice("/api/aso".length)];
    if (!route) return Response.json({ error: "Not found." }, { status: 404 });
    const post = request.method === "POST";
    if (
      post &&
      (!request.headers.get("content-type")?.startsWith("application/json") ||
        Number(request.headers.get("content-length")) > 16384)
    )
      return Response.json(
        { error: "Submit a JSON request up to 16 KB." },
        { status: 400 },
      );
    try {
      const data = route[0].parse(
        post
          ? await request.json().catch(() => null)
          : Object.fromEntries(searchParams),
      );
      if (data.store && data.id) checkId(data.store, data.id);
      if (data.store === "ios" && data.dev && !/^\d{1,15}$/.test(data.dev))
        return Response.json(
          { error: "Use the numeric artist ID from the developer page." },
          { status: 400 },
        );
      return Response.json(await route[1](data, tr));
    } catch (error) {
      const [status, message] = safeError(error);
      return Response.json({ error: message }, { status });
    }
  });
}
