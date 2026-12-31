const $ = (s, el = document) => el.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const STORE = { android: "Google Play", ios: "App Store" };
const DEPTH = { android: 30, ios: 200 }; // results each store lets us read for a search
const COUNTRIES = {
  us: "United States",
  fr: "France",
  gb: "United Kingdom",
  ca: "Canada",
  es: "Spain",
  mx: "Mexico",
  de: "Germany",
  it: "Italy",
  br: "Brazil",
  ma: "Morocco",
  be: "Belgium",
  au: "Australia",
};
const APP_NAV = [
  ["overview", "Overview", "layers"],
  ["tracking", "Rank tracking", "trend"],
  ["reviews", "Reviews", "star"],
  ["competitors", "Competitors", "users"],
  ["listing", "Listing", "pen"],
];
const NAV = [
  ["", [["dashboard", "Dashboard", "home"]]],
  [
    "Research",
    [
      ["keywords", "Keywords", "search"],
      ["charts", "Top charts", "bars"],
    ],
  ],
  ["app", APP_NAV],
];
const isAppView = (v) => APP_NAV.some(([id]) => id === v);

let workspace;
const state = {
  view: "dashboard",
  app: null,
  store: localStorage.store === "ios" ? "ios" : "android",
  country: /^[a-z]{2}$/.test(localStorage.country)
    ? localStorage.country
    : "us",
  chart: "free",
  category: "",
  seed: "",
  checking: "",
};
let tracked = [];

// One authored icon set: 24px grid, 1.8 stroke, round caps.
const PATHS = {
  home: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bars: '<path d="M5 20v-6M12 20V5M19 20v-9"/>',
  layers:
    '<path d="m12 4 8 4-8 4-8-4z"/><path d="m4 12.5 8 4 8-4"/><path d="m4 16.5 8 4 8-4"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  star: '<path d="m12 4 2.4 5.2 5.6.7-4.1 3.9 1.1 5.6-5-2.8-5 2.8 1.1-5.6L4 9.900l5.600-.7z"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.500 6.500-5.500s5.700 2 6.500 5.500"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7"/><path d="M18 14.800c1.800.7 3 2.400 3.500 5.200"/>',
  pen: '<path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z"/><path d="m13.500 6.500 4 4"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.300-5.600"/><path d="M20 4v5h-5"/>',
  trash:
    '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  chevrons: '<path d="m8 10 4-4 4 4M8 14l4 4 4-4"/>',
  save: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>',
  out: '<path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5"/>',
  alert: '<path d="M12 3.500 2.500 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.800 2.800L16 10"/>',
  approx: '<path d="M5 10c2-2 4-2 7 0s5 2 7 0M5 15c2-2 4-2 7 0s5 2 7 0"/>',
};
const icon = (name, size = 16, label, fill = "none") =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${PATHS[name]}</svg>`;

// Each store has its own colour and logo, so two versions of one app never look the same.
const LOGO = {
  android:
    '<path d="M2.500 17.500a9.500 9.500 0 0 1 19 0z"/><path d="M7.300 9.800 5.200 6.200M16.700 9.800l2.100-3.600" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/><g fill="var(--s-bg)"><circle cx="7.800" cy="14" r="1.200"/><circle cx="16.200" cy="14" r="1.200"/></g>',
  ios: '<path d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>',
};
const logo = (s, size = 14) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${LOGO[s]}</svg>`;
const storeTag = (s) =>
  `<span class="tag store ${s}">${logo(s)}<span>${STORE[s]}</span></span>`;

// ---------- Data ----------
const explain = (m) =>
  /not found|404/i.test(m)
    ? "App not found in this market. Check the listing ID or switch countries."
    : /failed to fetch|networkerror|load failed/i.test(m)
      ? "Could not reach OpenRankLab. Check your connection and try again."
      : /503|429|too many/i.test(m)
        ? "The store has temporarily limited requests. Retry in a minute."
        : m;
async function api(path, opts = {}) {
  const res = await fetch(
    path.replace(/^\/api\/(?!lab)/, "/api/aso/"),
    opts.body
      ? {
          ...opts,
          headers: { "content-type": "application/json" },
          body: JSON.stringify(opts.body),
        }
      : opts,
  ).catch((e) => {
    throw new Error(explain(e.message));
  });
  if (res.status === 401) {
    location.replace("/login");
    throw new Error("Sign in again.");
  }
  const data = await res
    .json()
    .catch(() => ({ error: "Request failed. Retry later." }));
  if (!res.ok) throw new Error(explain(data.error || res.statusText));
  return data;
}
const post = (path, body) => api(path, { method: "POST", body });
const qs = (o) => new URLSearchParams(o).toString();
const ref = (a) => ({
  store: a.store,
  id: String(a.app_id ?? a.id),
  country: a.country ?? state.country,
}); // tracked rows keep the store id in app_id
const rowOf = (a) =>
  a &&
  tracked.find(
    (t) => t.store === a.store && t.app_id === a.id && t.country === a.country,
  );
const href = (view, a = state.app) =>
  `#${view}/${a.store}/${encodeURIComponent(a.id)}/${a.country}`;
const words = (s) =>
  s
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

// Accept a store URL or a raw id.
function parseAppId(v) {
  v = v.trim();
  const play = v.match(/[?&]id=([\w.]+)/);
  if (play) return { store: "android", id: play[1] };
  const ios = v.match(/apps\.apple\.com\/.*id(\d+)/);
  if (ios) return { store: "ios", id: ios[1] };
  return { store: /^\d+$/.test(v) ? "ios" : "android", id: v };
}
// Google developer ids can be numbers too, but much longer than Apple's.
function parseDeveloper(v) {
  v = v.trim();
  const ios =
    v.match(/apps\.apple\.com\/.*id(\d+)/)?.[1] ?? v.match(/^\d{6,11}$/)?.[0];
  const play = v.match(/[?&]id=([^&]+)/)?.[1];
  return ios
    ? { store: "ios", dev: ios }
    : {
        store: "android",
        dev: play ? decodeURIComponent(play.replace(/\+/g, " ")) : v,
      };
}

// ---------- Pieces ----------
const compact = (n) =>
  n == null ? "—" : Intl.NumberFormat("en", { notation: "compact" }).format(n);
const oneDecimal = (n) => Number(n).toFixed(1);
const day = (d) => {
  if (!d) return "—";
  const x = new Date(d);
  return isNaN(x)
    ? "—"
    : x.toLocaleDateString("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};
const utc = (d) => new Date(`${d.replace(" ", "T")}Z`); // SQLite dates are UTC without saying so
const when = (d) =>
  utc(d).toLocaleString("en", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const img = (src) =>
  src
    ? `<img src="${esc(src)}" alt="" loading="lazy">`
    : '<span class="ph"></span>';
const appCell = (a, sub = a.developer, to, cls = "") =>
  `<${to ? `a href="${esc(to)}"` : "div"} class="app ${cls}">${img(a.icon)}<span class="tx"><b>${esc(a.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></${to ? "a" : "div"}>`;
const listingURL = (a) =>
  a.store === "ios"
    ? `https://apps.apple.com/${a.country}/app/id${a.id}`
    : `https://play.google.com/store/apps/details?id=${encodeURIComponent(a.id)}&gl=${a.country}`;
const score = (n) =>
  n
    ? `<span class="score">${icon("star", 13, "", "currentColor")}${oneDecimal(n)}</span>`
    : '<span class="muted">—</span>';
const stars = (n) =>
  `<span class="stars" role="img" aria-label="${Number(n)} out of 5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i > n ? "off" : ""}">${icon("star", 14, "", "currentColor")}</span>`).join("")}</span>`;
const difficulty = (v) =>
  `var(--k${v >= 70 ? 4 : v >= 50 ? 3 : v >= 30 ? 2 : 1})`;
const meter = (v, color = "var(--bar)") =>
  `<div class="meter"><i><b style="width:${v}%;background:${color}"></b></i><span>${v}</span></div>`;
const skeleton = (n = 5) =>
  `<div class="body" style="display:grid;gap:18px" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<div class="sk" style="width:${92 - ((i * 17) % 45)}%"></div>`).join("")}</div>`;
const empty = (title, text, action = "") =>
  `<div class="empty"><b>${title}</b><p>${text}</p>${action}</div>`;
const panel = (title, body, end = "") =>
  `<section class="panel"><header><h2>${title}</h2>${end ? `<div class="end">${end}</div>` : ""}</header>${body}</section>`;
const seg = (name, value, options) =>
  `<div class="seg" role="group" data-seg="${name}">${Object.entries(options)
    .map(
      ([v, l]) =>
        `<button type="button" value="${v}" aria-pressed="${v === String(value)}">${l}</button>`,
    )
    .join("")}</div>`;
const countrySelect = (value) =>
  `<select data-country aria-label="Country">${Object.entries({
    ...COUNTRIES,
    ...(!COUNTRIES[value] && { [value]: value.toUpperCase() }),
  })
    .map(
      ([c, n]) =>
        `<option value="${esc(c)}" ${c === value ? "selected" : ""}>${esc(n)}</option>`,
    )
    .join("")}</select>`;
const statusEl =
  '<span class="status" id="st" role="status" aria-live="polite"></span>';
function say(msg = "", err = false) {
  const st = $("#st");
  if (st) {
    st.textContent = msg;
    st.classList.toggle("err", err);
  }
}

async function busy(btn, msg, fn) {
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  say(msg);
  try {
    await fn();
    say();
    return true;
  } catch (e) {
    say(e.message, true);
    return false;
  } finally {
    btn.disabled = false;
    btn.removeAttribute("aria-busy");
  }
}
async function load(el, fn, lines) {
  el.innerHTML = skeleton(lines);
  el.setAttribute("aria-busy", "true");
  try {
    await fn();
  } catch (e) {
    el.innerHTML = empty(
      "Could not load this view",
      esc(e.message),
      `<button class="btn">${icon("refresh")}Retry</button>`,
    );
    $(".btn", el).onclick = () => load(el, fn, lines);
  } finally {
    el.removeAttribute("aria-busy");
  }
}
function saveCsv(name, rows) {
  const text = rows
    .map((r) =>
      r
        .map(
          (v) =>
            `"${String(v ?? "")
              .replace(/^(\s*[=+@-])/, "'$1")
              .replace(/"/g, '""')}"`,
        )
        .join(";"),
    )
    .join("\r\n");
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/csv" })),
    download: `${name}.csv`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}
function toggleRow(tr, fill) {
  const open = tr.nextElementSibling?.matches(".detail");
  $(".kw", tr).setAttribute("aria-expanded", String(!open));
  if (open) return tr.nextElementSibling.remove();
  tr.insertAdjacentHTML(
    "afterend",
    `<tr class="detail"><td colspan="${tr.cells.length}"></td></tr>`,
  );
  fill(tr.nextElementSibling.cells[0]);
}
const topTen = (el, store, country, term) =>
  load(
    el,
    async () => {
      const d = await api(`/api/search?${qs({ store, country, term })}`);
      el.innerHTML = `<p class="small muted" style="margin-bottom:8px">Top 10 for “${esc(d.keyword)}” · Popularity ${d.popularity} · Difficulty ${d.difficulty} · ${d.autocomplete ? `Suggested after ${d.autocomplete.prefix} letters` : "No autocomplete match"}</p>
    <div class="scroll"><table><tbody>${d.top.map((a, i) => `<tr><td class="num muted" style="width:44px">${i + 1}</td><td>${appCell(a, a.developer, href("overview", { ...a, country }))}</td><td class="r">${score(a.score)}</td><td class="r muted">${store === "android" ? `${compact(a.installs)} installs` : `${compact(a.ratings)} ratings`}</td></tr>`).join("")}</tbody></table></div>`;
    },
    4,
  );

// ---------- Ranks ----------
// Rank now against the last check at least 7 days old, or the oldest one known.
function week(k, store) {
  if (k.history.length < 2) return null;
  const limit = Date.now() - 7 * 864e5;
  const old =
    k.history.findLast((h) => utc(h.checked_at) <= limit) ?? k.history[0];
  const out = DEPTH[store] + 1;
  return { from: old.rank, to: k.rank, d: (old.rank ?? out) - (k.rank ?? out) };
}
function delta(m) {
  if (!m) return '<span class="muted small">new</span>';
  if (!m.d) return '<span class="muted">—</span>';
  return `<span class="delta ${m.d > 0 ? "up" : "down"}">${icon(m.d > 0 ? "up" : "down", 13, m.d > 0 ? "up" : "down")}${m.from == null ? "new" : m.to == null ? "lost" : Math.abs(m.d)}</span>`;
}
const rankText = (r, store) =>
  r == null ? `outside the results returned by ${STORE[store]}` : `#${r}`;
const rankCell = (k, store) =>
  !k.checkedAt
    ? '<span class="muted small">pending</span>'
    : k.rank == null
      ? `<span class="muted num" title="${rankText(null, store)}">Unlisted</span>`
      : `<span class="rank ${k.rank === 1 ? "first" : k.rank <= 10 ? "top" : ""}">${k.rank}</span>`;
const best = (k) =>
  Math.min(...k.history.filter((h) => h.rank).map((h) => h.rank));
const byRank = (a, b) =>
  (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.keyword.localeCompare(b.keyword);

function spark(history) {
  const pts = history.filter((h) => h.rank);
  if (pts.length < 2) return "";
  const lo = Math.min(...pts.map((p) => p.rank)),
    span = Math.max(...pts.map((p) => p.rank)) - lo || 1;
  return `<svg width="92" height="24" aria-hidden="true"><polyline points="${pts.map((p, i) => `${2 + (i / (pts.length - 1)) * 88},${4 + ((p.rank - lo) / span) * 16}`).join(" ")}" fill="none" stroke="var(--bar)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function rankChart(history, store, W) {
  const ranks = history.filter((h) => h.rank).map((h) => h.rank);
  if (history.length < 2)
    return '<p class="muted small">Check again to plot the first two positions.</p>';
  if (!ranks.length)
    return `<p class="muted small">Outside the results returned by ${STORE[store]} at every check.</p>`;
  const H = 168,
    L = 34,
    R = 14,
    T = 26,
    B = 24;
  const lo = Math.max(1, Math.min(...ranks) - 1),
    hi = Math.max(lo + 4, Math.max(...ranks) + 1);
  const t = history.map((h) => +utc(h.checked_at)),
    t0 = t[0],
    t1 = t.at(-1);
  const x = (i) => L + ((t[i] - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (r) =>
    r == null ? H - B : T + ((r - lo) / (hi - lo)) * (H - T - B - 12);
  const short = new Intl.DateTimeFormat(
    "en",
    new Date(t0).toDateString() === new Date(t1).toDateString()
      ? { hour: "numeric", minute: "2-digit" }
      : { day: "numeric", month: "short" },
  ).format;
  let path = "";
  history.forEach((h, i) => {
    if (h.rank)
      path += `${history[i - 1]?.rank ? "L" : "M"}${x(i).toFixed(1)} ${y(h.rank).toFixed(1)}`;
  });
  const ticks = [...new Set([lo, Math.round((lo + hi) / 2), hi])];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rank ${rankText(history[0].rank, store)} on ${short(t0)}, ${rankText(history.at(-1).rank, store)} on ${short(t1)}">
    ${ticks.map((r) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(r)}" y2="${y(r)}"/><text x="${L - 8}" y="${y(r) + 4}" text-anchor="end">${r}</text>`).join("")}
    <text x="${L}" y="${H - 4}">${short(t0)}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${short(t1)}</text><path class="ln" d="${path}"/>
    ${history
      .map((h, i) => {
        const a = i ? (x(i - 1) + x(i)) / 2 : L - 6,
          b = i < t.length - 1 ? (x(i) + x(i + 1)) / 2 : W;
        return `<g class="pt"><rect x="${a}" y="0" width="${Math.max(b - a, 1)}" height="${H - B}" fill="transparent"/><circle class="${h.rank ? "" : "out"}" cx="${x(i)}" cy="${y(h.rank)}" r="4"/>
        <g class="tip"><line x1="${x(i)}" x2="${x(i)}" y1="${T - 6}" y2="${H - B}"/><text x="${x(i)}" y="12" text-anchor="${x(i) < 100 ? "start" : x(i) > W - 100 ? "end" : "middle"}">${short(t[i])} : ${rankText(h.rank, store)}</text></g></g>`;
      })
      .join("")}</svg>`;
}

// ---------- Screens ----------
const VIEWS = {};
const pageHead = (title, tools = "") =>
  `<header class="head"><h1>${title}</h1><div class="tools">${statusEl}${tools}</div></header>`;
const storeTools = () =>
  seg(
    "store",
    state.store,
    Object.fromEntries(
      Object.keys(STORE).map((s) => [
        s,
        `<span class="${s}">${logo(s)}${STORE[s]}</span>`,
      ]),
    ),
  ) + countrySelect(state.country);

function appHead(title, tools = "") {
  const a = state.app,
    row = rowOf(a),
    known = row ?? a;
  return `<header class="head"><h1>${title}</h1><a class="who app xs" href="${esc(href("overview"))}">${img(known.icon)}<span>${esc(known.title ?? a.id)}</span></a>${storeTag(a.store)}
    <div class="tools">${statusEl}${tools}${row ? "" : `<button class="btn primary" data-follow>${icon("plus")}Track</button>`}${countrySelect(a.country)}</div></header>`;
}

async function checkApp(app) {
  const results = [];
  for (let i = 0; i < app.keywords.length; i += 5) {
    const batch = await post("/api/check", {
      id: app.id,
      keywords: app.keywords.slice(i, i + 5).map((k) => k.keyword),
    });
    results.push(...batch.results);
  }
  return { results };
}
VIEWS.dashboard = (root) => {
  const kws = tracked.flatMap((a) =>
    a.keywords.map((k) => ({ ...k, app: a, move: week(k, a.store) })),
  );
  const last = kws
    .map((k) => k.checkedAt)
    .filter(Boolean)
    .sort()
    .at(-1);
  const moved = kws
    .filter((k) => k.move?.d)
    .sort((a, b) => Math.abs(b.move.d) - Math.abs(a.move.d));
  const moves = (list, none) =>
    list.length
      ? `<ul class="moves">${list
          .slice(0, 6)
          .map(
            (k) =>
              `<li>${appCell({ title: k.keyword, icon: k.app.icon }, k.app.title, href("tracking", ref(k.app)))}${storeTag(k.app.store)}<span class="path">${k.move.from ?? `>${DEPTH[k.app.store]}`} → ${k.move.to ?? `>${DEPTH[k.app.store]}`}</span>${delta(k.move)}</li>`,
          )
          .join("")}</ul>`
      : `<div class="body muted small">${none}</div>`;
  root.innerHTML = `${pageHead("Dashboard", kws.length ? `<button class="btn" id="all" ${state.checking ? 'disabled aria-busy="true"' : ""}>${icon("refresh")}Check all ranks</button>` : "")}
    ${
      tracked.length
        ? `<p class="muted">${tracked.length} ${tracked.length === 1 ? "app" : "apps"}, ${kws.length} tracked keywords, ${kws.filter((k) => k.rank && k.rank <= 10).length} in the top 10.${last ? ` Last checked ${when(last)}. Ranks update daily.` : ""}</p>
    <div class="cols">${panel(
      "Rising this week",
      moves(
        moved.filter((k) => k.move.d > 0),
        "No keywords moved up this week.",
      ),
    )}${panel(
      "Falling this week",
      moves(
        moved.filter((k) => k.move.d < 0),
        "No keywords moved down this week.",
      ),
    )}</div>
    ${panel(
      "Tracked apps",
      `<div class="scroll"><table><thead><tr><th>App</th><th>Rating</th><th class="r">Reviews</th><th class="r">Installs</th><th class="r">Keywords</th><th class="r">Top 10</th><th>Best rank</th></tr></thead><tbody>
      ${Object.keys(STORE)
        .map((s) => {
          const apps = tracked.filter((a) => a.store === s);
          return apps.length
            ? `<tr class="group ${s}"><th colspan="7" scope="rowgroup"><span>${logo(s, 16)}${STORE[s]}<small>${apps.length} app${apps.length > 1 ? "s" : ""}</small></span></th></tr>${apps
                .map((a) => {
                  const top = [...a.keywords].sort(byRank)[0];
                  return `<tr class="${s}" data-row="${a.id}"><td>${appCell(a, COUNTRIES[a.country] ?? a.country.toUpperCase(), href("tracking", ref(a)))}</td><td data-f="score"><div class="sk" style="width:34px"></div></td><td class="r" data-f="ratings"></td><td class="r" data-f="installs"></td>
        <td class="r">${a.keywords.length}</td><td class="r">${a.keywords.filter((k) => k.rank && k.rank <= 10).length}</td><td>${top?.rank ? `<span class="row" style="flex-wrap:nowrap">${rankCell(top, a.store)}<span class="small muted">${esc(top.keyword)}</span></span>` : '<span class="muted">—</span>'}</td></tr>`;
                })
                .join("")}`
            : "";
        })
        .join("")}</tbody></table></div>`,
    )}`
        : ""
    }
    ${panel(
      tracked.length ? "Add apps" : "Track your first app",
      `<div class="body cols">
      <form id="add"><label class="field"><span class="small">Store link, Android package or Apple ID</span><span class="row"><input id="appid" placeholder="com.example.app" required>${countrySelect(state.country)}<button class="btn primary">${icon("plus")}Track</button></span></label></form>
      <form id="dev"><label class="field"><span class="small">Developer name, store link or artist ID</span><span class="row"><input id="devid" placeholder="Developer name" required><button class="btn">Find apps</button></span></label></form></div><div id="devlist"></div>`,
    )}`;

  // Ratings come from the stores: the table is usable before they land.
  for (const a of tracked)
    api(`/api/app?${qs(ref(a))}`)
      .catch(() => ({}))
      .then((d) => {
        const tr = $(`[data-row="${a.id}"]`, root);
        if (!tr) return;
        $("[data-f=score]", tr).innerHTML = score(d.score);
        $("[data-f=ratings]", tr).textContent = compact(d.ratings);
        $("[data-f=installs]", tr).textContent = d.installs
          ? `${compact(d.installs)}+`
          : "—";
      });
  if (state.checking) say(state.checking);
  const all = $("#all", root);
  if (all)
    all.onclick = async () => {
      const due = tracked.filter((a) => a.keywords.length);
      all.disabled = true;
      all.setAttribute("aria-busy", "true");
      let failed = 0;
      for (const [i, a] of due.entries()) {
        say((state.checking = `Checking ${i + 1}/${due.length} · ${a.title}`));
        await checkApp(a).then(
          (r) => {
            if (r.results.some((x) => x.error)) failed++;
          },
          () => {
            failed++;
          },
        );
      }
      state.checking = "";
      if (state.view === "dashboard") await render();
      if (failed)
        say(
          `${failed} app${failed > 1 ? "s" : ""} could not be fully checked. Retry later.`,
          true,
        );
    };
  $("#add", root).onsubmit = (e) => {
    e.preventDefault();
    busy(e.submitter, "Adding…", async () => {
      const a = await post("/api/tracked", {
        ...parseAppId($("#appid").value),
        country: $("#add [data-country]").value,
      });
      location.hash = href("tracking", ref(a));
    });
  };
  $("#dev", root).onsubmit = (e) => {
    e.preventDefault();
    const { store, dev } = parseDeveloper($("#devid").value),
      country = $("#add [data-country]").value;
    busy(e.submitter, "Looking up apps…", async () => {
      const list = await api(`/api/developer?${qs({ store, dev, country })}`);
      $("#devlist").innerHTML = list.length
        ? `<div class="scroll"><table><tbody>${list.map((a) => `<tr><td><label class="row" style="flex-wrap:nowrap"><input type="checkbox" value="${esc(a.id)}" ${rowOf({ ...a, country }) ? "disabled" : "checked"}>${appCell(a, rowOf({ ...a, country }) ? "Already tracked" : a.developer)}</label></td></tr>`).join("")}</tbody></table></div><div class="body"><button class="btn primary">Track selected</button></div>`
        : '<p class="body muted">No apps found for this developer in this country.</p>';
      const go = $("#devlist .btn");
      if (go)
        go.onclick = () =>
          busy(go, "Importing…", async () => {
            for (const c of root.querySelectorAll(
              "#devlist input:checked:not(:disabled)",
            ))
              await post("/api/tracked", { store, id: c.value, country });
            await render();
          });
    });
  };
};

VIEWS.keywords = (root) => {
  root.innerHTML = `${pageHead("Keywords", storeTools())}
    <form class="searchbar" id="f">${icon("search", 18)}<input id="seed" aria-label="Seed keyword" placeholder="Try a keyword such as social networking" value="${esc(state.seed)}" required><button class="btn quiet" value="one">Check keyword</button><button class="btn primary">Explore</button></form><section class="panel" id="out"></section>`;
  const out = $("#out", root),
    { store, country } = state;
  const mine = tracked.filter((a) => a.store === store);
  const ideas = [
    ...new Set(
      mine
        .filter((a) => a.country === country)
        .flatMap((a) => a.keywords.map((k) => k.keyword)),
    ),
  ].slice(0, 14);
  out.innerHTML = empty(
    "Explore store searches",
    "Enter a keyword to see related store suggestions. Opportunity favors high estimated demand and lower competition. Scores are estimates from autocomplete and top results.",
    ideas.length
      ? `<p class="small">Or start with one of your tracked keywords</p><div class="chips" style="justify-content:center">${ideas.map((k) => `<button class="chip" data-seed="${esc(k)}">${esc(k)}</button>`).join("")}</div>`
      : "",
  );

  const research = (seed) =>
    load(
      out,
      async () => {
        const terms = await api(`/api/ideas?${qs({ store, country, seed })}`);
        // Keep each store lookup inside one Worker's request budget.
        const rows = [];
        for (let i = 0; i < terms.length; i += 2) {
          if (!root.isConnected || state.seed !== seed) return;
          say(
            `Checking ${Math.min(i + 2, terms.length)} of ${terms.length} suggestions…`,
          );
          rows.push(
            ...(await Promise.all(
              terms.slice(i, i + 2).map(async (keyword) => {
                try {
                  const { top, ...metrics } = await api(
                    `/api/search?${qs({ store, country, term: keyword })}`,
                  );
                  return { ...metrics, leader: top[0]?.title ?? null };
                } catch (e) {
                  return { keyword, error: e.message };
                }
              }),
            )),
          );
        }
        say();
        if (!root.isConnected || state.seed !== seed) return;
        let sort = "opportunity",
          dir = -1;
        const COLS = {
          keyword: "Keyword",
          popularity: "Popularity",
          difficulty: "Difficulty",
          opportunity: "Opportunity",
          leader: "Current leader",
        };
        const draw = () => {
          rows.sort(
            (a, b) =>
              !!a.error - !!b.error ||
              dir *
                (typeof a[sort] === "number"
                  ? a[sort] - b[sort]
                  : String(a[sort] ?? "").localeCompare(String(b[sort] ?? ""))),
          );
          $(".scroll", out).innerHTML = `<table><thead><tr>${Object.entries(
            COLS,
          )
            .map(
              ([k, l]) =>
                `<th ${k === sort ? `aria-sort="${dir < 0 ? "descending" : "ascending"}"` : ""}><button data-sort="${k}">${l}${k === sort ? icon(dir < 0 ? "down" : "up", 12) : ""}</button></th>`,
            )
            .join(
              "",
            )}<th><span class="vh">Actions</span></th></tr></thead><tbody>
        ${rows
          .map((r) =>
            r.error
              ? `<tr><td>${esc(r.keyword)}</td><td colspan="5" class="muted small">${esc(explain(r.error))}</td></tr>`
              : `<tr data-open="${esc(r.keyword)}"><td><button class="kw" aria-expanded="false">${esc(r.keyword)}</button></td><td>${meter(r.popularity)}</td><td>${meter(r.difficulty, difficulty(r.difficulty))}</td><td><span class="opp">${r.opportunity}</span></td><td class="small muted">${esc(r.leader)}</td>
          <td class="r">${mine.length ? `<button class="btn sm" data-track="${esc(r.keyword)}">${icon("plus", 14)}Track</button>` : ""}</td></tr>`,
          )
          .join("")}</tbody></table>`;
        };
        const current = mine.find((a) => a === rowOf(state.app)) ?? mine[0];
        out.innerHTML = `<header><h2>${rows.length} keywords related to “${esc(seed)}”</h2><div class="end">${mine.length ? `<label class="row small muted">Track for <select id="for">${mine.map((a) => `<option value="${a.id}" ${a === current ? "selected" : ""}>${esc(a.title)} · ${a.country.toUpperCase()}</option>`).join("")}</select></label>` : ""}<button class="btn sm" id="csv">${icon("save", 14)}CSV</button></div></header><div class="scroll"></div>`;
        draw();
        $("#csv", out).onclick = () =>
          saveCsv(`keywords-${seed}`, [
            Object.values(COLS),
            ...rows
              .filter((r) => !r.error)
              .map((r) => Object.keys(COLS).map((k) => r[k])),
          ]);
        out.onclick = async (e) => {
          const s = e.target.closest("[data-sort]"),
            t = e.target.closest("[data-track]"),
            tr = e.target.closest("tr[data-open]");
          if (s) {
            dir =
              s.dataset.sort === sort
                ? -dir
                : s.dataset.sort === "keyword" || s.dataset.sort === "leader"
                  ? 1
                  : -1;
            sort = s.dataset.sort;
            draw();
          } else if (t) {
            if (
              await busy(t, "", () =>
                post("/api/keywords", {
                  id: Number($("#for", out).value),
                  keywords: [t.dataset.track],
                }),
              )
            ) {
              t.innerHTML = `${icon("check", 14)}Tracked`;
              t.disabled = true;
            }
          } else if (tr)
            toggleRow(tr, (el) => topTen(el, store, country, tr.dataset.open));
        };
      },
      9,
    );
  $("#f", root).onsubmit = (e) => {
    e.preventDefault();
    state.seed = $("#seed", root).value.trim();
    out.onclick = null;
    if (e.submitter?.value === "one") {
      out.innerHTML = '<div class="body"></div>';
      topTen($(".body", out), store, country, state.seed);
    } else research(state.seed);
  };
  if (state.seed) research(state.seed);
};

VIEWS.charts = async (root) => {
  root.innerHTML = `${pageHead("Top charts", storeTools())}<section class="panel"><header>${seg("chart", state.chart, { free: "Free", paid: "Paid", grossing: "Grossing" })}<select id="cat" aria-label="Category"><option value="">All categories</option></select><div class="end"><input id="q" type="search" aria-label="Filter" placeholder="Filter by name"></div></header><div id="out"></div></section>`;
  const out = $("#out", root),
    { store, country, chart, category } = state;
  $("#cat", root).onchange = (e) => {
    state.category = e.target.value;
    render();
  };
  api("/api/categories")
    .then((list) => {
      $("#cat", root).insertAdjacentHTML(
        "beforeend",
        list
          .map(
            (c) =>
              `<option value="${c.id}" ${c.id === category ? "selected" : ""}>${esc(c.label)}</option>`,
          )
          .join(""),
      );
    })
    .catch(() => {});
  await load(
    out,
    async () => {
      const rows = await api(
        `/api/charts?${qs({ store, country, chart, category })}`,
      );
      if (!rows.length) {
        out.innerHTML = empty(
          "Chart unavailable",
          "The store did not return this chart. Try another category or country.",
        );
        return;
      }
      const counts = Object.create(null),
        skip = new Set(
          "with your from and the app apps for pour avec les des para con".split(
            " ",
          ),
        );
      for (const a of rows)
        for (const w of new Set(a.title.toLowerCase().split(/[^\p{L}]+/u)))
          if (w.length > 2 && !skip.has(w)) counts[w] = (counts[w] || 0) + 1;
      const common = Object.entries(counts)
        .filter(([, n]) => n >= 3)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12);
      const draw = () => {
        const q = $("#q", root).value.toLowerCase(),
          list = rows.filter((a) =>
            `${a.title} ${a.developer}`.toLowerCase().includes(q),
          );
        $(".scroll", out).innerHTML = list.length
          ? `<table><thead><tr><th>Rank</th><th>App</th><th>Rating</th>${store === "ios" ? '<th class="r">Reviews</th>' : ""}<th class="r">Price</th></tr></thead><tbody>${list.map((a) => `<tr><td class="num" style="width:64px">${a.rank}</td><td><span class="row" style="flex-wrap:nowrap">${appCell(a, a.developer, href("overview", { ...a, country }))}${rowOf({ ...a, country }) ? '<span class="tag mine">Tracked</span>' : ""}</span></td><td>${score(a.score)}</td>${store === "ios" ? `<td class="r">${compact(a.ratings)}</td>` : ""}<td class="r muted">${a.free ? "Free" : a.price != null ? `${esc(a.price)} $` : esc(a.priceLabel || "—")}</td></tr>`).join("")}</tbody></table>`
          : empty(
              "No matching results",
              "Try a shorter app or developer name.",
            );
      };
      out.innerHTML = `${common.length ? `<div class="body" style="border-bottom:1px solid var(--line);padding-bottom:12px"><p class="small muted" style="margin-bottom:8px">Common words in app titles. Select one to explore its keywords.</p><div class="chips">${common.map(([w, n]) => `<button class="chip" data-seed="${esc(w)}">${esc(w)}<span>${n}</span></button>`).join("")}</div></div>` : ""}<div class="scroll"></div>`;
      draw();
      $("#q", root).oninput = draw;
    },
    10,
  );
};

VIEWS.overview = async (root) => {
  const a = state.app;
  root.innerHTML = `${appHead("Overview")}<div id="out"><section class="panel">${skeleton(8)}</section></div>`;
  const out = $("#out", root);
  out.style.cssText =
    "display:grid;gap:14px;grid-template-columns:minmax(0,1fr)";
  await load(
    out,
    async () => {
      const d = await api(`/api/app?${qs(a)}`);
      remember(a, d);
      const total = Object.values(d.histogram ?? {}).reduce((s, n) => s + n, 0);
      const facts = {
        Developer: esc(d.developer),
        Category: esc(d.genre),
        Price: d.free
          ? "Free"
          : d.price != null
            ? `${esc(d.price)} $`
            : esc(d.priceLabel || "—"),
        ...(a.store === "android" && {
          Installs: d.installs ? `${compact(d.installs)}+` : "—",
        }),
        Version: esc(d.version ?? "—"),
        Updated: day(d.updated),
        Released: day(d.released),
        "Age rating": esc(d.contentRating ?? "—"),
      };
      out.innerHTML = `<div class="cols side"><section class="panel"><header><h2>Ratings</h2></header><div class="body">${total || d.ratings ? `<p style="margin-bottom:12px">${score(d.score)} <span class="muted small">from ${compact(d.ratings ?? total)} ratings</span></p>${total ? histogram(d.histogram) : ""}` : '<p class="muted small">No rating data is available for this market yet.</p>'}</div></section>
      <section class="panel"><header>${appCell(d, d.summary)}<div class="end"><a class="btn sm" href="${esc(listingURL(a))}" target="_blank" rel="noreferrer">${icon("out", 14)}Open in ${STORE[a.store]}</a></div></header><div class="body"><dl class="facts">${Object.entries(
        facts,
      )
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${v || "—"}</dd></div>`)
        .join("")}</dl></div></section></div>
      ${d.screenshots.length ? panel(`${d.screenshots.length} screenshots`, `<div class="shots" tabindex="0" role="region" aria-label="Screenshots">${d.screenshots.map((s) => `<img src="${esc(s)}" alt="" loading="lazy">`).join("")}</div>`) : ""}
      ${d.releaseNotes ? panel("Release notes", `<div class="body"><p class="prose">${esc(d.releaseNotes)}</p></div>`) : ""}
      ${d.description ? panel("Description", `<div class="body"><p class="prose cut">${esc(d.description)}</p><button class="btn sm" id="more" style="margin-top:10px">Show more</button></div>`, `<span class="small muted num">${d.description.length} / 4000 characters</span>`) : ""}`;
      const more = $("#more", out);
      if (more)
        more.onclick = () => {
          const cut = $(".prose.cut, .prose.all", out);
          const open = cut.classList.toggle("cut");
          cut.classList.toggle("all", !open);
          more.textContent = open ? "Show more" : "Show less";
        };
    },
    8,
  );
};
function histogram(h, pressed, clickable) {
  const max = Math.max(...Object.values(h), 1);
  return `<div class="hist">${[5, 4, 3, 2, 1].map((n) => `<button type="button" ${clickable ? `data-star="${n}" aria-pressed="${pressed === n}"` : "disabled"} aria-label="${n} stars · ${h[n] ?? 0}"><span class="score">${n}${icon("star", 12, "", "currentColor")}</span><i><b style="width:${(100 * (h[n] ?? 0)) / max}%"></b></i><span>${compact(h[n] ?? 0)}</span></button>`).join("")}</div>`;
}

VIEWS.tracking = (root) => {
  const a = state.app,
    row = rowOf(a),
    store = a.store;
  const last = row?.keywords
    .map((k) => k.checkedAt)
    .filter(Boolean)
    .sort()
    .at(-1);
  root.innerHTML = appHead(
    "Rank tracking",
    row
      ? `${row.keywords.length ? `<button class="btn" id="check">${icon("refresh")}Check ranks</button>` : ""}<button class="btn icon quiet danger" id="del" title="Stop tracking this app" aria-label="Stop tracking this app">${icon("trash")}</button>`
      : "",
  );
  if (!row) {
    root.insertAdjacentHTML(
      "beforeend",
      `<section class="panel">${empty("This app is not tracked here yet", `Track daily positions in ${STORE[store]} (${COUNTRIES[a.country] ?? a.country.toUpperCase()}).`, `<button class="btn primary" data-follow>${icon("plus")}Track</button>`)}</section>`,
    );
    return;
  }
  const kws = [...row.keywords].sort(byRank);
  root.insertAdjacentHTML(
    "beforeend",
    `<section class="panel"><header><h2>${kws.length} ${kws.length === 1 ? "keyword" : "keywords"}</h2><span class="small muted">${last ? `Checked ${when(last)}. ` : ""}${STORE[store]} returns up to ${DEPTH[store]} results per search.</span>${kws.length ? `<div class="end"><button class="btn sm" id="csv">${icon("save", 14)}CSV</button></div>` : ""}</header>
    ${
      kws.length
        ? `<div class="scroll"><table><thead><tr><th>Keyword</th><th>Rank</th><th>7 days</th><th>Best</th><th class="hide-s">History</th><th><span class="vh">Actions</span></th></tr></thead><tbody>${kws.map((k) => `<tr data-open="${esc(k.keyword)}"><td><button class="kw" aria-expanded="false">${esc(k.keyword)}</button></td><td>${rankCell(k, store)}</td><td>${delta(week(k, store))}</td><td class="num">${isFinite(best(k)) ? best(k) : '<span class="muted">—</span>'}</td><td class="hide-s">${spark(k.history)}</td><td class="r"><button class="btn icon sm quiet danger" data-rm="${esc(k.keyword)}" title="Remove" aria-label="Remove ${esc(k.keyword)}">${icon("x", 14)}</button></td></tr>`).join("")}</tbody></table></div>`
        : empty(
            "No keywords tracked",
            "Add searches you want to rank for. Visit Keywords to find ideas.",
          )
    }
    <form class="body row" id="add" style="border-top:1px solid var(--line)"><input aria-label="Keywords to add" placeholder="Add keywords separated by commas" required><button class="btn">${icon("plus")}Add</button></form></section>`,
  );
  root.onclick = (e) => {
    const rm = e.target.closest("[data-rm]"),
      tr = e.target.closest("tr[data-open]");
    if (rm)
      busy(rm, "", async () => {
        await api(
          `/api/keywords?${qs({ id: row.id, keyword: rm.dataset.rm })}`,
          { method: "DELETE" },
        );
        await render();
      });
    else if (tr)
      toggleRow(tr, (el) => {
        const k = kws.find((x) => x.keyword === tr.dataset.open);
        el.innerHTML = '<div style="margin-bottom:16px"></div><div></div>';
        el.firstChild.innerHTML = rankChart(
          k.history,
          store,
          Math.min(900, Math.max(280, el.firstChild.clientWidth)),
        );
        topTen(el.lastChild, store, a.country, k.keyword);
      });
  };
  const check = async () => {
    const result = await checkApp(row);
    await render();
    if (result.results.some((r) => r.error))
      throw new Error("Some keywords could not be checked. Try again later.");
  };
  if ($("#check", root))
    $("#check", root).onclick = (e) =>
      busy(
        e.currentTarget,
        "Checking ranks. Allow a few seconds per keyword…",
        check,
      );
  $("#del", root).onclick = (e) => {
    if (
      confirm(
        `Stop tracking ${row.title}? This will delete its entire rank history.`,
      )
    )
      busy(e.currentTarget, "", async () => {
        await api(`/api/tracked?id=${row.id}`, { method: "DELETE" });
        state.app = null;
        workspace.selected_app = null;
        location.hash = "dashboard";
      });
  };
  $("#add", root).onsubmit = (e) => {
    e.preventDefault();
    busy(e.submitter, "Adding…", async () => {
      await post("/api/keywords", {
        id: row.id,
        keywords: words($("input", e.target).value),
      });
      await render();
    });
  };
  if ($("#csv", root))
    $("#csv", root).onclick = () =>
      saveCsv(`ranks-${row.title}`, [
        ["Keyword", "Rank", "Best", "Checked"],
        ...kws.map((k) => [
          k.keyword,
          k.rank ?? "Unlisted",
          isFinite(best(k)) ? best(k) : "",
          k.checkedAt,
        ]),
      ]);
};

const plain = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "");
VIEWS.reviews = async (root) => {
  const a = state.app;
  root.innerHTML = `${appHead("Reviews")}<div id="out"></div>`;
  const out = $("#out", root);
  await load(
    out,
    async () => {
      const [d, r] = await Promise.all([
        api(`/api/app?${qs(a)}`),
        api(`/api/reviews?${qs(a)}`),
      ]);
      remember(a, d);
      if (!r.reviews.length) {
        out.innerHTML = `<section class="panel">${empty("No written reviews in this market", "Try another country or read competitor reviews for ideas on what to improve.", `<a class="btn" href="${esc(href("competitors"))}">View competitors</a>`)}</section>`;
        return;
      }
      let star = 0,
        group = "all",
        q = "";
      const recent = Object.fromEntries(
        [1, 2, 3, 4, 5].map((n) => [
          n,
          r.reviews.filter((x) => x.score === n).length,
        ]),
      );
      const chips = (
        all,
        list = all.filter((w) => !plain(d.title).includes(plain(w.word))),
      ) =>
        list.length
          ? `<div class="chips">${list.map((w) => `<button class="chip" data-word="${esc(w.word)}" aria-pressed="false">${esc(w.word)}<span>${w.count}</span></button>`).join("")}</div>`
          : '<p class="small muted">No recurring words in this group yet.</p>';
      out.innerHTML = `<div class="cols side"><div style="display:grid;gap:14px"><section class="panel"><header><h2>Recent reviews</h2></header><div class="body"><p style="margin-bottom:12px">${score(d.score)} <span class="muted small">store rating from ${compact(d.ratings)} ratings</span></p><div id="hist"></div></div></section>
      ${panel("Common complaints", `<div class="body">${chips(r.words.negative)}</div>`)}${panel("What people like", `<div class="body">${chips(r.words.positive)}</div>`)}</div>
      <section class="panel"><header id="filters"></header><div id="list"></div></section></div>`;
      $("#filters", out).innerHTML =
        `${seg("group", group, { all: "All", bad: "1 to 3 stars", good: "4 and 5 stars" })}<div class="end"><input id="q" type="search" aria-label="Search reviews" placeholder="Search reviews"></div>`;
      const draw = () => {
        const list = r.reviews.filter(
          (x) =>
            (!star || x.score === star) &&
            (group === "all" || (group === "bad") === x.score <= 3) &&
            plain(`${x.title} ${x.text}`).includes(plain(q)),
        );
        $("#hist", out).innerHTML = histogram(recent, star, true);
        out
          .querySelectorAll("[data-word]")
          .forEach((b) => b.setAttribute("aria-pressed", b.dataset.word === q));
        out
          .querySelectorAll("[data-seg=group] button")
          .forEach((b) =>
            b.setAttribute("aria-pressed", !star && b.value === group),
          );
        $("#list", out).innerHTML =
          `<p class="small muted" style="padding:10px 16px 0">${list.length} of ${r.reviews.length} recent reviews</p>` +
          (list
            .map(
              (x) =>
                `<article class="review"><div class="meta">${stars(x.score)}<span>${day(x.date)}</span><span>${esc(x.author)}</span>${x.version ? `<span>v${esc(x.version)}</span>` : ""}</div>${x.title ? `<h3>${esc(x.title)}</h3>` : ""}<p>${esc(x.text)}</p>${x.reply ? `<div class="reply"><b>Developer response</b><br>${esc(x.reply)}</div>` : ""}</article>`,
            )
            .join("") ||
            empty(
              "No matching reviews",
              "Try a broader filter or clear your search.",
            ));
      };
      out.onclick = (e) => {
        const s = e.target.closest("[data-star]"),
          w = e.target.closest("[data-word]"),
          g = e.target.closest("[data-seg=group] button");
        if (s) {
          star = star === Number(s.dataset.star) ? 0 : Number(s.dataset.star);
          group = "all";
        } else if (w) {
          q = q === w.dataset.word ? "" : w.dataset.word;
          $("#q", out).value = q;
        } else if (g) {
          group = g.value;
          star = 0;
        } else return;
        draw();
      };
      $("#q", out).oninput = (e) => {
        q = e.target.value;
        draw();
      };
      draw();
    },
    9,
  );
};

VIEWS.competitors = async (root) => {
  const a = state.app;
  root.innerHTML = `${appHead("Competitors")}<div id="out" style="display:grid;gap:14px;grid-template-columns:minmax(0,1fr)"></div>`;
  const out = $("#out", root);
  await load(
    out,
    async () => {
      const d = await api(`/api/competitors?${qs(a)}`);
      remember(a, d.app);
      const second = a.store === "ios" ? "Subtitle" : "Short description";
      out.innerHTML = `${panel("Keyword gaps", `<div class="body">${d.keywordGaps.length ? `<p class="small muted" style="margin-bottom:10px">Each count shows how many competitors use a word in their title or ${second.toLowerCase()}. Select a word to estimate demand.</p><div class="chips">${d.keywordGaps.map((g) => `<button class="chip" data-seed="${esc(g.word)}">${esc(g.word)}<span>${g.apps}</span></button>`).join("")}</div>` : '<p class="muted small">Your listing already covers their most common words.</p>'}</div>`)}
      <section class="panel"><header><h2>${d.competitors.length} competitors</h2></header>${
        d.competitors.length
          ? `<div class="scroll"><table><thead><tr><th>App</th><th class="hide-s">${second}</th><th>Rating</th><th class="r">${a.store === "android" ? "Installs" : "Reviews"}</th><th><span class="vh">Reviews</span></th></tr></thead><tbody>${d.competitors
              .map((c) => {
                const to = { ...c, country: a.country };
                return `<tr><td>${appCell(c, c.developer, href("overview", to))}</td><td class="small muted hide-s">${esc(c.summary) || "—"}</td><td>${score(c.score)}</td><td class="r">${compact(a.store === "android" ? c.installs : c.ratings)}</td><td class="r"><a class="btn sm" href="${esc(href("reviews", to))}">Read reviews</a></td></tr>`;
              })
              .join("")}</tbody></table></div>`
          : empty(
              "No competitors found",
              "Try another country or check back when the store has more data.",
            )
      }</section>`;
    },
    9,
  );
};

const mark = (ok, near) =>
  ok
    ? `<span class="yes">${icon("check", 16, "yes")}</span>`
    : near
      ? `<span class="near" title="Words present in a different order">${icon("approx", 16, "words present in a different order")}</span>`
      : `<span class="no">${icon("x", 16, "no")}</span>`;
VIEWS.listing = (root) => {
  const a = state.app,
    targets = rowOf(a)?.keywords.map((k) => k.keyword) ?? [];
  root.innerHTML = `${appHead("Listing")}<form class="searchbar" id="f">${icon("search", 18)}<input id="kws" aria-label="Target keywords" placeholder="Target keywords separated by commas" value="${esc(targets.join(", "))}"><button class="btn primary">Analyze</button></form><div id="out" style="display:grid;gap:14px;grid-template-columns:minmax(0,1fr)"></div>`;
  const out = $("#out", root);
  const run = () =>
    load(
      out,
      async () => {
        const d = await api(
          `/api/analyze?${qs({ ...a, keywords: $("#kws", root).value })}`,
        );
        remember(a, d.app);
        const L = d.limits,
          second = L.summaryName,
          order = ["warn", "tip", "ok"];
        out.innerHTML = `<div class="cols">${panel(
          "Recommendations",
          `<div class="body"><ul class="advice">${[...d.advice]
            .sort((x, y) => order.indexOf(x.level) - order.indexOf(y.level))
            .map(
              (x) =>
                `<li class="${x.level}">${icon({ warn: "alert", tip: "info", ok: "ok" }[x.level])}<span>${esc(x.text)}</span></li>`,
            )
            .join("")}</ul></div>`,
        )}
      ${panel("Keyword placement", `<div class="scroll"><table><thead><tr><th>Keyword</th><th>Title</th><th>${esc(second)}</th><th class="r">Description</th></tr></thead><tbody>${d.keywords.map((k) => `<tr><td>${esc(k.keyword)}</td><td>${mark(k.inTitle)}</td><td>${mark(k.inSummary, k.wordsCovered && !k.inTitle)}</td><td class="r">${k.inDescription} times</td></tr>`).join("")}</tbody></table></div>`)}</div>
      ${panel("Draft", `<div class="body"><div class="field"><label for="d-title">Title<span id="c-title" class="num"></span></label><input id="d-title" value="${esc(d.app.title)}"><div class="seen" id="p-title"></div>${ideas("title", d.ideas.title)}</div><div class="field" style="margin:0"><label for="d-summary">${esc(second)}<span id="c-summary" class="num"></span></label><input id="d-summary" value="${esc(d.app.summary)}"><div class="seen" id="p-summary"></div>${ideas("summary", d.ideas.summary)}</div></div>`, '<span class="small muted">Only you see this draft. Copy changes to the store console to publish them.</span>')}`;
        const kws = d.keywords
          .map((k) => esc(k.keyword).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .sort((x, y) => y.length - x.length);
        const update = () => {
          for (const f of ["title", "summary"]) {
            const v = $(`#d-${f}`, out).value,
              c = $(`#c-${f}`, out);
            c.textContent = `${v.length}/${L[f]}`;
            c.classList.toggle("over", v.length > L[f]);
            $(`#p-${f}`, out).innerHTML = kws.length
              ? esc(v).replace(
                  new RegExp(`(${kws.join("|")})`, "gi"),
                  "<mark>$1</mark>",
                )
              : esc(v);
          }
        };
        out.oninput = update;
        update();
        out.onclick = (e) => {
          const b = e.target.closest("[data-idea]");
          if (b) {
            $(`#d-${b.dataset.idea}`, out).value = b.textContent;
            update();
          }
        };
      },
      9,
    );
  const ideas = (field, list) =>
    list.length
      ? `<div class="chips">${list.map((t) => `<button class="chip" data-idea="${field}">${esc(t)}</button>`).join("")}</div>`
      : "";
  $("#f", root).onsubmit = (e) => {
    e.preventDefault();
    run();
  };
  run();
};

// ---------- Shell ----------
// An app opened from a list or a link is known by its id only until the store names it.
function remember(a, d) {
  if (state.app !== a) return;
  Object.assign(a, { title: d.title, icon: d.icon });
  const who = $(".head .who");
  if (who) who.innerHTML = `${img(a.icon)}<span>${esc(a.title)}</span>`;
  drawShell();
}
function drawShell() {
  const a = state.app,
    name = a && (rowOf(a) ?? a);
  $("#nav").innerHTML = NAV.map(([group, items]) =>
    group === "app" && !a
      ? ""
      : `${group ? `<h2>${esc(group === "app" ? (name.title ?? a.id) : group)}</h2>` : ""}${items.map(([v, label, ic]) => `<a href="${esc(isAppView(v) ? href(v) : `#${v}`)}" ${v === state.view ? 'aria-current="page"' : ""}>${icon(ic, 17)}${label}</a>`).join("")}`,
  ).join("");
  $("#nav [aria-current]")?.scrollIntoView({
    block: "nearest",
    inline: "nearest",
  }); // the bar scrolls sideways on a phone
  $("#switcher").innerHTML =
    `${a ? appCell({ title: name.title ?? a.id, icon: name.icon }, `${STORE[a.store]} · ${COUNTRIES[a.country] ?? a.country.toUpperCase()}`).replace("</div>", `<span class="badge ${a.store}">${logo(a.store, 11)}</span></div>`) : "<span>Select an app</span>"}${icon("chevrons", 15)}`;
  const to = isAppView(state.view) ? state.view : "overview";
  $("#apps").innerHTML = `${Object.keys(STORE)
    .map((s) => {
      const list = tracked.filter((t) => t.store === s);
      return list.length
        ? `<h2 class="${s}">${logo(s)}${STORE[s]}</h2>${list.map((t) => appCell(t, COUNTRIES[t.country] ?? t.country.toUpperCase(), href(to, ref(t))).replace("<a ", t === (a && rowOf(a)) ? '<a aria-current="true" ' : "<a ")).join("")}`
        : "";
    })
    .join("")}
    <form><input aria-label="Open another app" placeholder="Store URL or ID" required><button class="btn">Open</button></form>`;
}
async function render() {
  let view = "",
    store,
    id,
    country;
  try {
    [view, store, id, country] = location.hash
      .slice(1)
      .split("/")
      .map(decodeURIComponent);
  } catch {
    /* a mangled link opens the dashboard */
  }
  state.view = Object.hasOwn(VIEWS, view) ? view : "dashboard";
  if (
    Object.hasOwn(STORE, store) &&
    /^[\w.]{1,255}$/.test(id) &&
    /^[a-z]{2}$/.test(country || "us")
  ) {
    const same = state.app?.store === store && state.app.id === id;
    state.app = {
      store,
      id,
      country: country || "us",
      ...(same && { title: state.app.title, icon: state.app.icon }),
    };
  }
  const root = Object.assign(document.createElement("div"), {
    className: "page",
  });
  $("#main").replaceChildren(root);
  $("#main").scrollTop = 0; // late answers of the previous screen land in a detached node
  await load(root, async () => {
    if (!workspace) {
      workspace = (await api("/api/lab")).workspace;
      if (workspace.mode !== "aso")
        await saveWorkspace({ mode: "aso", onboarded: true });
      theme(workspace.theme);
    }
    tracked = await api("/api/tracked");
    root.innerHTML = "";
    if (!root.isConnected) return;
    if (!state.app && tracked.length)
      state.app = ref(
        tracked.find((a) => a.id === workspace.selected_app) ?? tracked[0],
      );
    const current = rowOf(state.app);
    if (current && current.id !== workspace.selected_app)
      await saveWorkspace({ selected_app: current.id });
    if (isAppView(state.view) && !state.app) state.view = "dashboard";
    drawShell();
    document.title = `${[...NAV.flatMap(([, i]) => i)].find(([v]) => v === state.view)[1]} · OpenRankLab`;
    VIEWS[state.view](root);
  });
}
function explore(seed) {
  if (isAppView(state.view)) {
    localStorage.store = state.store = state.app.store;
    localStorage.country = state.country = state.app.country;
  }
  state.seed = seed;
  if (state.view === "keywords") render();
  else location.hash = "keywords";
}
async function saveWorkspace(changes) {
  await post("/api/lab/workspace", changes);
  Object.assign(workspace, changes);
}
function theme(value) {
  document.documentElement.style.colorScheme =
    value === "system" ? "light dark" : value;
  $("#theme").textContent = `Theme · ${value}`;
  localStorage.setItem("theme-preference", value);
}
$("#seo").onclick = (e) =>
  busy(e.currentTarget, "Switching…", async () => {
    await saveWorkspace({ mode: "seo", onboarded: true });
    location.assign("/");
  });
$("#aso").onclick = () => {
  location.hash = "dashboard";
};
$("#theme").onclick = (e) =>
  busy(e.currentTarget, "", async () => {
    const next = { dark: "light", light: "system", system: "dark" }[
      workspace.theme
    ];
    await saveWorkspace({ theme: next });
    theme(next);
  });
document.addEventListener("click", (e) => {
  const seed = e.target.closest("[data-seed]"),
    follow = e.target.closest("[data-follow]"),
    s = e.target.closest("[data-seg=store] button, [data-seg=chart] button");
  if (seed) explore(seed.dataset.seed);
  if (follow)
    busy(follow, "Adding…", async () => {
      await post("/api/tracked", {
        store: state.app.store,
        id: state.app.id,
        country: state.app.country,
      });
      await render();
    });
  if (s) {
    const key = s.parentElement.dataset.seg;
    state[key] = s.value;
    if (key === "store") localStorage.store = s.value;
    render();
  }
});
document.addEventListener("change", (e) => {
  if (!e.target.matches(".head [data-country]")) return;
  if (isAppView(state.view))
    location.hash = href(state.view, { ...state.app, country: e.target.value });
  else {
    localStorage.country = state.country = e.target.value;
    render();
  }
});
$("#apps").addEventListener("click", (e) => {
  if (e.target.closest("a")) $("#apps").hidePopover();
});
$("#apps").addEventListener("submit", (e) => {
  e.preventDefault();
  const a = parseAppId($("input", e.target).value);
  $("#apps").hidePopover();
  location.hash = href("overview", {
    ...a,
    country: state.app?.country ?? state.country,
  });
});
window.addEventListener("hashchange", render);
render();

// ---------- Treg credit ----------
async function loadCredits() {
  const el = $("#credits");
  try {
    const { usd } = await api("/api/credits");
    if (usd == null) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    $("b", el).textContent = "$" + usd.toFixed(2);
    el.classList.toggle("low", usd < 1); // same threshold as OpenSEO
  } catch {
    el.hidden = false;
    $("b", el).textContent = "unavailable";
    el.classList.remove("low");
  }
}
loadCredits();
setInterval(() => {
  if (!document.hidden) loadCredits();
}, 60_000);
window.addEventListener("focus", loadCredits); // back from the top-up page
