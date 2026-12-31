// Tracked apps, keywords and rank history in a local SQLite file (data/open-aso.db).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { getApp, rankOf, langFor } from './aso.mjs';

const dir = new URL('../data/', import.meta.url);
mkdirSync(dir, { recursive: true });
export const db = new DatabaseSync(process.env.OPEN_ASO_DB || new URL('open-aso.db', dir).pathname);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS apps (
    id INTEGER PRIMARY KEY, store TEXT NOT NULL, app_id TEXT NOT NULL, country TEXT NOT NULL, lang TEXT NOT NULL,
    title TEXT, icon TEXT, developer TEXT, added_at TEXT DEFAULT (datetime('now')), UNIQUE (store, app_id, country));
  CREATE TABLE IF NOT EXISTS keywords (
    app INTEGER NOT NULL REFERENCES apps(id) ON DELETE CASCADE, keyword TEXT NOT NULL,
    added_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (app, keyword));
  CREATE TABLE IF NOT EXISTS ranks (
    app INTEGER NOT NULL REFERENCES apps(id) ON DELETE CASCADE, keyword TEXT NOT NULL, rank INTEGER,
    checked_at TEXT DEFAULT (datetime('now')));
  CREATE INDEX IF NOT EXISTS ranks_by_kw ON ranks (app, keyword, checked_at);
  PRAGMA foreign_keys = ON;
`);

export async function trackApp(store, appId, country = 'us', lang) {
  lang = langFor(country, lang);
  const a = await getApp(store, appId, country, lang); // validates the app exists
  db.prepare(`INSERT INTO apps (store, app_id, country, lang, title, icon, developer) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT (store, app_id, country) DO UPDATE SET title=excluded.title, icon=excluded.icon, developer=excluded.developer`)
    .run(store, a.id, country, lang, a.title, a.icon, a.developer);
  return db.prepare('SELECT * FROM apps WHERE store=? AND app_id=? AND country=?').get(store, a.id, country);
}

export const untrackApp = (id) => db.prepare('DELETE FROM apps WHERE id=?').run(id).changes > 0;
const appRow = (id) => {
  const a = db.prepare('SELECT * FROM apps WHERE id=?').get(Number(id));
  if (!a) throw new Error(`no tracked app with id ${id}`);
  return a;
};

export function addKeywords(id, keywords) {
  appRow(id);
  const ins = db.prepare('INSERT OR IGNORE INTO keywords (app, keyword) VALUES (?, ?)');
  for (const k of keywords.map((term) => term.trim().toLowerCase()).filter(Boolean)) ins.run(Number(id), k);
}
export const removeKeyword = (id, keyword) =>
  db.prepare('DELETE FROM keywords WHERE app=? AND keyword=?').run(Number(id), keyword.toLowerCase()).changes > 0;

export function listTracked() {
  const apps = db.prepare('SELECT * FROM apps ORDER BY store, title').all();
  const kws = db.prepare('SELECT keyword FROM keywords WHERE app=? ORDER BY keyword');
  const hist = db.prepare('SELECT rank, checked_at FROM ranks WHERE app=? AND keyword=? ORDER BY checked_at DESC LIMIT 30');
  return apps.map((a) => ({
    ...a,
    keywords: kws.all(a.id).map(({ keyword }) => {
      const h = hist.all(a.id, keyword);
      return { keyword, rank: h[0]?.rank ?? null, previous: h[1]?.rank ?? null, checkedAt: h[0]?.checked_at ?? null, history: h.reverse() };
    }),
  }));
}

export async function checkRanks(id) {
  const a = appRow(id);
  const kws = db.prepare('SELECT keyword FROM keywords WHERE app=?').all(a.id).map((r) => r.keyword);
  const ins = db.prepare('INSERT INTO ranks (app, keyword, rank) VALUES (?,?,?)');
  const out = [];
  for (const k of kws) { // sequential: rank checks pull up to 250 results each
    try {
      const rank = await rankOf(a.store, a.app_id, k, a.country, a.lang);
      ins.run(a.id, k, rank);
      out.push({ keyword: k, rank });
    } catch (e) { out.push({ keyword: k, error: e.message }); }
  }
  return { app: a.title, store: a.store, country: a.country, results: out };
}

// Daily refresh while the server runs (OpenSEO uses a launchd cron; here the server does it itself).
export function startDailyChecks(afterChecks) {
  const run = async () => {
    const due = db.prepare(`SELECT a.id FROM apps a WHERE EXISTS (SELECT 1 FROM keywords k WHERE k.app=a.id)
      AND COALESCE((SELECT MAX(checked_at) FROM ranks r WHERE r.app=a.id), '1970') < datetime('now', '-23 hours')`).all();
    for (const { id } of due) await checkRanks(id).catch((e) => console.error('daily check', id, e.message));
    await afterChecks(due.length > 0);
  };
  setTimeout(run, 60e3);
  setInterval(run, 3600e3);
}
