// Apple can limit iTunes API requests from shared Worker IPs. The same
// storefront publishes structured product data in its public HTML.
import { storeText } from "../../../vendor/store.js";

export function pageData(html) {
  const json = html.match(
    /<script\b[^>]*\bid="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/i,
  )?.[1];
  const page = json && JSON.parse(json).data?.[0]?.data;
  if (!page) throw Error("Missing App Store page data");
  return page;
}
const load = async (path) =>
  pageData(await storeText("https://apps.apple.com/" + path));
function artwork(image, width = 256) {
  if (
    !image?.template ||
    !/^https:\/\/[\w.-]+\.mzstatic\.com\//.test(image.template)
  )
    return null;
  const height =
    image.width && image.height
      ? Math.round((width * image.height) / image.width)
      : width;
  return image.template
    .replace("{w}", String(width))
    .replace("{h}", String(height))
    .replace("{c}", image.crop || "bb")
    .replace("{f}", "webp");
}

function ratingCount(label) {
  const m = /^(\d+(?:[.,]\d+)?)\s*([KMB])?$/i.exec(label);
  if (!m) return null;
  return Math.round(
    Number(m[1].replace(",", ".")) *
      ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase()] ?? 1),
  );
}
function listing(raw, country) {
  const item = raw?.lockup ?? raw;
  const id = String(item?.adamId ?? "");
  if (!/^[1-9]\d{0,14}$/.test(id) || !item.title) return null;
  const offer = item.offerDisplayProperties;
  return {
    id,
    appId: item.bundleId,
    title: item.title,
    icon: artwork(item.icon),
    subtitle: item.subtitle || item.developerTagline || "",
    developer: item.developerName || "",
    description: item.productDescription || "",
    url: `https://apps.apple.com/${country}/app/id${id}`,
    score: Number(item.rating) || null,
    reviews: ratingCount(item.ratingCount),
    free: offer?.isFree ?? null,
    price: offer?.isFree ? 0 : null,
    priceLabel: offer?.isFree ? null : offer?.titles?.standard,
    contentRating: item.ageRating,
  };
}
function rows(items, country) {
  const seen = new Set();
  return (items ?? [])
    .map((item) => listing(item, country))
    .filter((row) => row && !seen.has(row.id) && seen.add(row.id));
}
export function product(page, id, country) {
  const shelf = page.shelfMapping;
  const app = listing(page.lockup, country);
  if (!app || app.id !== String(id)) throw Error("App not found (404)");
  const info = shelf.information?.items ?? [];
  const version = shelf.mostRecentVersion?.items?.[0];
  const updated = Date.parse(version?.secondarySubtitle ?? "");
  const ratings = shelf.productRatings?.items?.[0];
  const counts = ratings?.ratingCounts;
  return {
    ...app,
    developer:
      page.developerAction?.title ||
      app.developer ||
      info.find((i) => i.title === "Seller")?.summary,
    description:
      shelf.description?.items?.[0]?.paragraph?.text || app.description,
    primaryGenre: info.find((i) => i.title === "Category")?.summary,
    contentRating:
      app.contentRating || info.find((i) => i.title === "Age Rating")?.summary,
    updated: Number.isFinite(updated) ? new Date(updated).toISOString() : null,
    version: version?.primarySubtitle?.replace(/^Version\s+/i, ""),
    releaseNotes: version?.text,
    screenshots: (shelf.product_media_phone_?.items ?? [])
      .map((item) => artwork(item.screenshot, 640))
      .filter(Boolean),
    reviews: ratings?.totalNumberOfRatings ?? app.reviews,
    score: ratings?.ratingAverage ?? app.score,
    histogram:
      counts?.length === 5
        ? Object.fromEntries(counts.map((n, i) => [5 - i, Math.round(n)]))
        : null,
    similar: rows(shelf.similarItems?.items, country),
  };
}
export async function appleProduct(id, country) {
  return product(await load(`${country}/app/id${id}`), id, country);
}
export async function appleSearch(term, country, num) {
  const page = await load(
    `${country}/iphone/search?term=${encodeURIComponent(term)}`,
  );
  const results = page.shelves?.find((s) => s.contentType === "searchResult");
  if (!results && !page.message) throw Error("Missing search results");
  return rows(results?.items, country).slice(0, num);
}
export async function appleDeveloper(id, country) {
  if (!/^[1-9]\d{0,14}$/.test(id)) throw Error("Wrong store");
  const page = await load(`${country}/developer/id${id}`);
  return rows(
    page.shelves.flatMap((s) => s.items),
    country,
  );
}
export async function appleCharts(chart, genre, country) {
  if (chart === "grossing") throw Error("Chart unavailable");
  const page = await load(`${country}/iphone/charts/${genre || 36}`);
  const segment = page.segments?.find((s) => s.chart === "top-" + chart);
  const result = rows(
    segment?.shelves.flatMap((s) => s.items),
    country,
  );
  if (!result.length) throw Error("Chart unavailable");
  return result;
}
