// Core ASO logic shared by the web API and the MCP server. Free public sources only:
// Google Play web (google-play-scraper) and Apple iTunes Search / search hints (app-store-scraper).
import gplay from "../../../vendor/play/index.js";
import { storeText } from "../../../vendor/store.js";
import {
  appleProduct,
  appleSearch,
  appleDeveloper,
  appleCharts,
} from "./apple-pages.mjs";
import { cached } from "./cache.mjs";
import appstore from "../../../vendor/apple/index.js";

export const STORES = ["android", "ios"];
const LANG_BY_COUNTRY = {
  us: "en",
  gb: "en",
  ca: "en",
  au: "en",
  fr: "fr",
  be: "fr",
  ma: "fr",
  es: "es",
  mx: "es",
  de: "de",
  it: "it",
  br: "pt",
  pt: "pt",
};
export const langFor = (country, lang) =>
  lang || LANG_BY_COUNTRY[country] || "en";

function checkStore(store) {
  if (!STORES.includes(store))
    throw new Error(`store must be "android" or "ios", got "${store}"`);
}

const decode = (t) =>
  (t || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

function normalize(store, a) {
  if (store === "android")
    return {
      store,
      id: a.appId,
      title: decode(a.title),
      summary: decode(a.summary),
      developer: a.developer,
      icon: a.icon,
      url: a.url,
      score: a.score ?? null,
      ratings: a.ratings ?? null,
      installs: a.minInstalls ?? null,
      genre: a.genre ?? null,
      free: a.free,
      price: a.price ?? 0,
      updated: a.updated ?? null,
      description: a.description,
    };
  return {
    store,
    id: String(a.id),
    bundleId: a.appId,
    title: a.title,
    summary: a.subtitle || "",
    developer: a.developer,
    icon: a.icon,
    url: a.url,
    score: a.score || null,
    ratings: a.reviews ?? null,
    installs: null,
    genre: a.primaryGenre ?? null,
    free: a.free,
    price: a.price ?? null,
    priceLabel: a.priceLabel,
    updated: a.updated ?? null,
    description: a.description,
  };
}

// What only the app page shows; search results and charts stay light.
const details = (store, a, histogram) => ({
  histogram: histogram ?? null,
  screenshots: a.screenshots ?? [],
  version: a.version ?? null,
  released: a.released ?? null,
  releaseNotes: decode(store === "android" ? a.recentChanges : a.releaseNotes),
  contentRating: a.contentRating ?? null,
});

const iosPage = (id, country) =>
  cached(`page:${country}:${id}`, () => appleProduct(id, country));

export async function getApp(store, id, country = "us", lang) {
  checkStore(store);
  lang = langFor(country, lang);
  return cached(`app:${store}:${country}:${lang}:${id}`, async () => {
    if (store === "android") {
      const a = await gplay.app({ appId: id, country, lang });
      if (!a.title) throw new Error("App not found (404)");
      return { ...normalize(store, a), ...details(store, a, a.histogram) };
    }
    const [record, page] = await Promise.allSettled([
      appstore.app({ id: Number(id), country, lang }),
      iosPage(id, country),
    ]);
    if (record.status === "rejected" && page.status === "rejected")
      throw page.reason;
    const detailsPage = page.status === "fulfilled" ? page.value : null;
    const a = record.status === "fulfilled" ? record.value : detailsPage;
    if (!a?.title || String(a.id) !== String(id))
      throw Error("App not found (404)");
    const histogram =
      detailsPage?.histogram ??
      (await appstore.ratings({ id: Number(id), country }).catch(() => null))
        ?.histogram;
    const merged = {
      ...detailsPage,
      ...a,
      subtitle: detailsPage?.subtitle,
      screenshots: a.screenshots?.length
        ? a.screenshots
        : detailsPage?.screenshots,
    };
    return {
      ...normalize(store, merged),
      ...details(store, merged, histogram),
    };
  });
}

export async function searchStore(
  store,
  term,
  country = "us",
  lang,
  num = 10,
  full = false,
) {
  checkStore(store);
  lang = langFor(country, lang);
  return cached(
    `search:${store}:${country}:${lang}:${num}:${full}:${term.toLowerCase()}`,
    async () => {
      if (store === "android")
        return (
          await gplay.search({ term, num, country, lang, fullDetail: full })
        ).map((a) => normalize(store, a));
      return (
        await appstore
          .search({
            term,
            num,
            country,
            lang: `${lang}-${country}`,
          })
          .catch(() => appleSearch(term, country, num))
      ).map((a) => normalize(store, a));
    },
  );
}

export async function suggest(store, term, country = "us", lang) {
  checkStore(store);
  lang = langFor(country, lang);
  return cached(
    `sug:${store}:${country}:${lang}:${term.toLowerCase()}`,
    async () => {
      // Google answers null when it has nothing to suggest, and the library trips on it.
      if (store === "android")
        return gplay.suggest({ term, country, lang }).catch((e) => {
          if (/null \(reading 'map'\)/.test(e.message)) return [];
          throw e;
        });
      return (await appstore.suggest({ term, country })).map((s) => s.term);
    },
    24 * 3600e3,
  );
}

export async function developerApps(store, dev, country = "us", lang) {
  checkStore(store);
  lang = langFor(country, lang);
  if (store === "android")
    return (await gplay.developer({ devId: dev, country, lang, num: 100 })).map(
      (a) => normalize(store, a),
    );
  if (!/^[1-9]\d{0,14}$/.test(dev)) throw Error("Wrong store");
  let r;
  try {
    r = JSON.parse(
      await storeText(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(dev)}&entity=software&country=${country}&limit=200`,
      ),
    );
    if (!Array.isArray(r.results)) throw Error("Missing results");
  } catch {
    return (await appleDeveloper(dev, country)).map((a) => normalize(store, a));
  }
  return r.results
    .filter((a) => a.wrapperType === "software")
    .map((a) => ({
      store,
      id: String(a.trackId),
      title: a.trackName,
      developer: a.artistName,
      icon: a.artworkUrl100,
      url: a.trackViewUrl,
      score: a.averageUserRating ?? null,
      ratings: a.userRatingCount ?? null,
    }));
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
// Android audience = installs (1 billion = 1), iOS audience = rating count (1 million = 1).
const strengthOf = (store, a) =>
  store === "android"
    ? clamp01(Math.log10((a.installs || 0) + 1) / 9)
    : clamp01(Math.log10((a.ratings || 0) + 1) / 6);

// How early the store's autocomplete proposes the keyword: popular terms come with a short prefix.
export async function autocompleteReach(store, term, country, lang) {
  const t = term.toLowerCase().trim();
  for (let n = Math.min(2, t.length); n <= t.length; n++) {
    if (t[n - 1] === " ") continue;
    const list = (await suggest(store, t.slice(0, n), country, lang)).map((s) =>
      s.toLowerCase().trim(),
    );
    const pos = list.indexOf(t);
    if (pos >= 0) return { prefix: n, position: pos + 1 };
  }
  return null;
}

// Pure scoring, kept separate so test.mjs can check it without network.
export function scoreKeyword(store, term, reach, top) {
  // Absolute prefix length (not a ratio), and long phrases count less: they are typed less often.
  const nWords = term.trim().split(/\s+/).length;
  const autocomplete = reach
    ? clamp01(1 - (reach.prefix - 2) / 18) *
      (1 - 0.05 * (reach.position - 1)) *
      0.85 ** (nWords - 1)
    : 0;
  const market = top.length ? median(top.map((a) => strengthOf(store, a))) : 0;
  const popularity = Math.round(100 * (0.65 * autocomplete + 0.35 * market));

  const words = term.toLowerCase().split(/\s+/).filter(Boolean);
  const titleMatch = top.length
    ? top.reduce((s, a) => {
        const title = (a.title || "").toLowerCase();
        if (title.includes(term.toLowerCase())) return s + 1;
        const hits = words.filter((w) => title.includes(w)).length;
        return s + (hits === words.length ? 0.6 : hits ? 0.25 : 0);
      }, 0) / top.length
    : 0;
  const strength = top.length
    ? top.reduce((s, a) => s + strengthOf(store, a), 0) / top.length
    : 0;
  const rating = top.length
    ? top.reduce((s, a) => s + (a.score || 0), 0) / top.length / 5
    : 0;
  const difficulty = Math.round(
    100 * (0.3 * titleMatch + 0.5 * strength + 0.2 * rating),
  );
  return {
    popularity,
    difficulty,
    opportunity: Math.round((popularity * (100 - difficulty)) / 100),
  };
}

export async function keywordMetrics(store, term, country = "us", lang) {
  checkStore(store);
  term = term.trim();
  const [reach, top] = await Promise.all([
    autocompleteReach(store, term, country, lang),
    searchStore(store, term, country, lang, 10, store === "android"),
  ]);
  return {
    keyword: term,
    store,
    country,
    ...scoreKeyword(store, term, reach, top),
    autocomplete: reach,
    top: top.map(({ description: _description, ...a }) => a),
  };
}

async function mapLimit(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]).catch(() => ({
          keyword: items[k],
          error: "Store unavailable. Try this term again.",
        }));
      }
    }),
  );
  return out;
}

export async function keywordIdeas(
  store,
  seed,
  country = "us",
  lang,
  limit = 15,
) {
  checkStore(store);
  seed = seed.trim().toLowerCase();
  const lists = await Promise.all([
    suggest(store, seed, country, lang),
    suggest(store, `${seed} `, country, lang),
  ]);
  return [
    ...new Set([seed, ...lists.flat().map((s) => s.toLowerCase().trim())]),
  ].slice(0, limit);
}
export async function researchKeywords(
  store,
  seed,
  country = "us",
  lang,
  limit = 15,
) {
  const terms = await keywordIdeas(store, seed, country, lang, limit);
  const rows = await mapLimit(terms, 3, async (t) => {
    const { top, ...m } = await keywordMetrics(store, t, country, lang);
    return { ...m, leader: top[0]?.title ?? null };
  });
  return rows.sort((a, b) => (b.opportunity ?? -1) - (a.opportunity ?? -1));
}

// Google Play's web search returns only 30 results (no next page since 2024); iTunes Search allows 200.
export const RANK_DEPTH = { android: 30, ios: 200 };
export async function rankOf(store, appId, term, country = "us", lang) {
  if (store === "ios") {
    // Rankings only need ordered IDs. A second, throttled lookup for all the
    // listings would throw away a successful deep search.
    const ids = await cached(
      `ranks:ios:${country}:${lang}:${term.toLowerCase()}`,
      async () => {
        try {
          const matches = await appstore.search({
            term,
            country,
            lang: `${langFor(country, lang)}-${country}`,
            num: RANK_DEPTH.ios,
            idsOnly: true,
          });
          return matches.map(String);
        } catch {
          return (await appleSearch(term, country, RANK_DEPTH.ios)).map(
            (a) => a.id,
          );
        }
      },
    );
    const position = ids.indexOf(String(appId));
    return position < 0 ? null : position + 1;
  }
  const list = await searchStore(store, term, country, lang, RANK_DEPTH[store]);
  const i = list.findIndex((a) => a.id === String(appId));
  return i < 0 ? null : i + 1;
}

const STOP = new Set(
  (
    "a an and all app apps the of for to in on with your you my by & - : | + free pro new best top " +
    "le la les de des du un une et pour avec en au aux sur votre mon ma mes el los las del y para con tu"
  ).split(" "),
);
export const tokens = (text) =>
  (text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

export async function competitors(store, id, country = "us", lang) {
  const app = await getApp(store, id, country, lang);
  lang = langFor(country, lang);
  let similar = [];
  try {
    similar =
      store === "android"
        ? await cached(`sim:a:${country}:${id}`, () =>
            gplay.similar({ appId: id, country, lang, fullDetail: true }),
          )
        : await iosPage(id, country)
            .then((a) => a.similar)
            .catch(() => appstore.similar({ id: Number(id), country, lang }));
  } catch {
    /* small apps often have no "similar" list */
  }
  // Google often lists the developer's own apps as "similar": those are not competitors.
  similar = similar
    .map((a) => normalize(store, a))
    .filter((a) => a.developer !== app.developer);
  if (similar.length < 5) {
    // Fall back to who wins the app's own title words in search.
    const term = tokens(app.title).slice(0, 2).join(" ") || app.title;
    similar.push(
      ...(
        await searchStore(store, term, country, lang, 15, store === "android")
      ).filter((a) => a.developer !== app.developer),
    );
  }
  const seen = new Set([app.id]);
  const list = similar
    .filter((a) => !seen.has(a.id) && seen.add(a.id))
    .slice(0, 15);

  const mine = new Set(tokens(`${app.title} ${app.summary}`));
  const counts = Object.create(null);
  for (const a of list)
    for (const w of new Set(tokens(`${a.title} ${a.summary}`)))
      counts[w] = (counts[w] || 0) + 1;
  const gaps = Object.entries(counts)
    .filter(([w, n]) => n >= 2 && !mine.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([word, apps]) => ({ word, apps }));
  return { app: strip(app), competitors: list.map(strip), keywordGaps: gaps };
}
const strip = ({ description: _description, ...a }) => a;

// One category list for both stores, so switching store keeps the category.
export const CATEGORIES = {
  books: ["Books", "BOOKS_AND_REFERENCE", "BOOKS"],
  business: ["Business", "BUSINESS", "BUSINESS"],
  education: ["Education", "EDUCATION", "EDUCATION"],
  entertainment: ["Entertainment", "ENTERTAINMENT", "ENTERTAINMENT"],
  finance: ["Finance", "FINANCE", "FINANCE"],
  food: ["Food and drink", "FOOD_AND_DRINK", "FOOD_AND_DRINK"],
  games: ["Games", "GAME", "GAMES"],
  health: ["Health and fitness", "HEALTH_AND_FITNESS", "HEALTH_AND_FITNESS"],
  lifestyle: ["Lifestyle", "LIFESTYLE", "LIFESTYLE"],
  medical: ["Medical", "MEDICAL", "MEDICAL"],
  music: ["Music", "MUSIC_AND_AUDIO", "MUSIC"],
  navigation: ["Navigation", "MAPS_AND_NAVIGATION", "NAVIGATION"],
  news: ["News", "NEWS_AND_MAGAZINES", "NEWS"],
  photo: ["Photo", "PHOTOGRAPHY", "PHOTO_AND_VIDEO"],
  productivity: ["Productivity", "PRODUCTIVITY", "PRODUCTIVITY"],
  shopping: ["Shopping", "SHOPPING", "SHOPPING"],
  social: ["Social networking", "SOCIAL", "SOCIAL_NETWORKING"],
  sports: ["Sports", "SPORTS", "SPORTS"],
  travel: ["Travel", "TRAVEL_AND_LOCAL", "TRAVEL"],
  tools: ["Tools", "TOOLS", "UTILITIES"],
  weather: ["Weather", "WEATHER", "WEATHER"],
};
export const CHARTS = {
  free: [gplay.collection.TOP_FREE, appstore.collection.TOP_FREE_IOS],
  paid: [gplay.collection.TOP_PAID, appstore.collection.TOP_PAID_IOS],
  grossing: [gplay.collection.GROSSING, appstore.collection.TOP_GROSSING_IOS],
};
export const categoryId = (store, key) =>
  store === "android"
    ? gplay.category[CATEGORIES[key][1]]
    : appstore.category[CATEGORIES[key][2]];

export async function topCharts(
  store,
  chart = "free",
  category = "",
  country = "us",
  lang,
) {
  checkStore(store);
  if (!CHARTS[chart]) throw new Error(`unknown chart "${chart}"`);
  if (category && !CATEGORIES[category])
    throw new Error(`unknown category "${category}"`);
  lang = langFor(country, lang);
  return cached(
    `top:${store}:${chart}:${category}:${country}:${lang}`,
    async () => {
      const opts = {
        collection: CHARTS[chart][store === "android" ? 0 : 1],
        country,
        num: 100,
        ...(category && { category: categoryId(store, category) }),
      };
      if (store === "android")
        return (await gplay.list({ ...opts, lang })).map((a, i) => ({
          rank: i + 1,
          ...strip(normalize(store, a)),
          summary: "",
        })); // Google puts the whole description there
      // Apple's chart gives the order but no ratings; the detailed call gives ratings but promises no order.
      const [order, full] = await Promise.all([
        appstore
          .list(opts)
          .catch(() => appleCharts(chart, opts.category, country)),
        appstore.list({ ...opts, fullDetail: true }).catch(() => []),
      ]);
      const byId = new Map(full.map((a) => [String(a.id), a]));
      return order.map((a, i) => ({
        rank: i + 1,
        ...strip(normalize(store, { ...a, ...byId.get(String(a.id)) })),
      }));
    },
  );
}

const REVIEW_STOP = new Set(
  (
    "cest jai est suis meme sans car tout tous toute toutes depuis comme toujours aucun aucune vraiment fois nada puedo tiene deja " +
    "this that these those have has had not but very just was were are is been being can cant could would should will dont doesnt didnt " +
    "they them their there then than what when where which who why how from out get got getting too like now still until want started many way every also only really much more even some any its ive about because after before into over use using used one make " +
    "est sont pas plus tres mais que qui dans cette ces tout tous fait faire etre avoir par sur bien trop aussi elle ils elles nous vous " +
    "que por una uno muy pero mas esta este esto como todo toda son hay sin ser bien porque cuando"
  ).split(" "),
);

// Words that several reviewers share, split by rating: what annoys and what pleases.
export function reviewWords(reviews) {
  const top = (list) => {
    const counts = Object.create(null);
    for (const r of list)
      for (const w of new Set(
        tokens(
          `${r.title || ""} ${r.text || ""}`
            .replace(/\b(?:[cdjlmnst]|qu)['’]/gi, "")
            .replace(/['’]/g, ""),
        ),
      ))
        if (!REVIEW_STOP.has(w)) counts[w] = (counts[w] || 0) + 1;
    return Object.entries(counts)
      .filter(([, n]) => n >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([word, count]) => ({ word, count }));
  };
  return {
    negative: top(reviews.filter((r) => r.score <= 3)),
    positive: top(reviews.filter((r) => r.score > 3)),
  };
}

// Apple's public review feed answers empty since 2026; the endpoint iTunes itself uses still works.
async function iosReviews(id, country) {
  const res = await storeText(
    `https://itunes.apple.com/WebObjects/MZStore.woa/wa/userReviewsRow?id=${encodeURIComponent(id)}&displayable-kind=11&startIndex=0&endIndex=100&sort=4`,
    {
      headers: {
        "User-Agent": "iTunes/12.13 (Macintosh; OS X 14.0)",
        "X-Apple-Store-Front": `${appstore.markets[country.toUpperCase()] ?? appstore.markets.US},29`,
      },
    },
  );
  return (JSON.parse(res).userReviewList ?? []).map((r) => ({
    id: r.userReviewId,
    author: r.name,
    date: r.date,
    score: r.rating,
    title: r.title,
    text: r.body,
    version: null,
    reply: r.developerResponse?.body ?? null,
  }));
}

export async function getReviews(store, id, country = "us", lang) {
  checkStore(store);
  lang = langFor(country, lang);
  return cached(
    `rev:${store}:${country}:${lang}:${id}`,
    async () => {
      const reviews =
        store === "ios"
          ? await iosReviews(id, country)
          : (
              await gplay.reviews({
                appId: id,
                country,
                lang,
                sort: gplay.sort.NEWEST,
                num: 150,
              })
            ).data.map((r) => ({
              id: r.id,
              author: r.userName,
              date: r.date,
              score: r.score,
              title: null,
              text: r.text,
              version: r.version,
              reply: r.replyText,
            }));
      return { reviews, words: reviewWords(reviews) };
    },
    3600e3,
  );
}

const LIMITS = {
  android: {
    title: 30,
    summary: 80,
    summaryName: "Short description",
    description: 4000,
  },
  ios: { title: 30, summary: 30, summaryName: "Subtitle", description: 4000 },
};

export function listingAdvice(app, keywords, gaps = []) {
  const L = LIMITS[app.store];
  const advice = [];
  const add = (level, text) => advice.push({ level, text });
  const title = app.title || "",
    summary = app.summary || "",
    desc = (app.description || "").toLowerCase();

  if (title.length > L.title)
    add(
      "warn",
      `Your title has ${title.length} characters. Shorten it to ${L.title}.`,
    );
  else if (title.length < L.title - 5)
    add(
      "tip",
      `Your title uses ${title.length}/${L.title} characters. You have room for ${L.title - title.length} more characters.`,
    );
  else
    add(
      "ok",
      `Your title makes good use of the available space (${title.length}/${L.title}).`,
    );
  if (!summary)
    add(
      "warn",
      `${L.summaryName} is missing or unavailable. Check this field in the store and add a short benefit if it is empty.`,
    );
  else if (summary.length < L.summary - 10)
    add(
      "tip",
      `${L.summaryName} uses ${summary.length}/${L.summary} characters. Consider adding a key benefit.`,
    );
  else
    add(
      "ok",
      `${L.summaryName} makes good use of the available space (${summary.length}/${L.summary}).`,
    );
  if (app.description != null) {
    if (desc.length < 1500)
      add(
        "tip",
        `Your description uses ${desc.length}/${L.description} characters. Add concrete uses that match your keywords.`,
      );
    if (app.store === "ios")
      add(
        "tip",
        "On iOS, prioritize the title, subtitle and private 100-character keyword field. The latter is only visible in App Store Connect.",
      );
  }

  const words = desc.split(/\s+/).length || 1;
  const kw = keywords.map((k) => {
    const k2 = k.toLowerCase();
    const count = desc.split(k2).length - 1;
    const row = {
      keyword: k,
      inTitle: title.toLowerCase().includes(k2),
      inSummary: summary.toLowerCase().includes(k2),
      inDescription: count,
      density: +((100 * count * k2.split(/\s+/).length) / words).toFixed(2),
    };
    // Stores match the words, not only the exact phrase: title + summary words can cover a keyword.
    const have = new Set(
      `${title} ${summary}`.toLowerCase().split(/[^\p{L}\p{N}]+/u),
    );
    row.wordsCovered = k2.split(/\s+/).every((w) => have.has(w));
    if (!row.inTitle && !row.inSummary) {
      if (row.wordsCovered)
        add(
          "ok",
          `All the words in “${k}” appear in the title or ${L.summaryName.toLowerCase()} in a different order.`,
        );
      else
        add(
          "warn",
          `“${k}” is missing from the title and ${L.summaryName.toLowerCase()}.`,
        );
    }
    if (app.store === "android" && app.description != null && count === 0)
      add("warn", `“${k}” is missing from the Google Play description.`);
    if (app.store === "android" && row.density > 3)
      add(
        "warn",
        `“${k}” has a density of ${row.density}%. Check for unnatural repetition.`,
      );
    return row;
  });

  // Simple deterministic ideas; Claude/Codex via MCP can write better copy from the same data.
  const brand = title.split(/[:\-–|]/)[0].trim();
  const pool = [...keywords, ...gaps.map((g) => g.word)].filter(
    (k) => !brand.toLowerCase().includes(k.toLowerCase()),
  );
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fit = (s, n) => (s.length <= n ? s : null);
  const ideas = { title: [], summary: [] };
  for (let i = 0; i < pool.length && ideas.title.length < 3; i++) {
    const t =
      fit(
        `${brand}: ${cap(pool[i])}${pool[i + 1] ? ` & ${cap(pool[i + 1])}` : ""}`,
        L.title,
      ) || fit(`${brand}: ${cap(pool[i])}`, L.title);
    if (t && !ideas.title.includes(t)) ideas.title.push(t);
  }
  for (let i = 0; i < pool.length && ideas.summary.length < 3; i++) {
    const s =
      fit(
        cap([pool[i], pool[i + 1], pool[i + 2]].filter(Boolean).join(", ")),
        L.summary,
      ) || fit(cap(pool[i]), L.summary);
    if (s && !ideas.summary.includes(s)) ideas.summary.push(s);
  }
  return { limits: L, keywords: kw, advice, ideas };
}

export async function analyzeListing(
  store,
  id,
  keywords = [],
  country = "us",
  lang,
) {
  const [app, comp] = await Promise.all([
    getApp(store, id, country, lang),
    competitors(store, id, country, lang),
  ]);
  const kws = keywords.length
    ? keywords
    : comp.keywordGaps.slice(0, 5).map((g) => g.word);
  return {
    app: { ...strip(app), descriptionLength: (app.description || "").length },
    ...listingAdvice(app, kws, comp.keywordGaps),
    keywordGaps: comp.keywordGaps,
  };
}
