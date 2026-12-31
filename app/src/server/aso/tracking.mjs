// OpenASO tracking, persisted by the installation's D1 adapter.
import { getApp, rankOf, langFor } from "./aso.mjs";

export function tracker(db) {
  async function trackApp(store, appId, country = "us", lang) {
    lang = langFor(country, lang);
    const app = await getApp(store, appId, country, lang);
    return db
      .prepare(
        `INSERT INTO aso_apps (store, app_id, country, lang, title, icon, developer) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(store,app_id,country) DO UPDATE SET title=excluded.title,icon=excluded.icon,developer=excluded.developer,lang=excluded.lang
      RETURNING *`,
      )
      .bind(
        store,
        app.id,
        country,
        lang,
        app.title,
        app.icon ?? null,
        app.developer ?? null,
      )
      .first();
  }

  async function untrackApp(id) {
    const [, change] = await db.batch([
      db
        .prepare(
          "UPDATE lab_workspace SET selected_app=NULL WHERE selected_app=?",
        )
        .bind(id),
      db.prepare("DELETE FROM aso_apps WHERE id=?").bind(id),
    ]);
    return change.meta.changes > 0;
  }
  async function appRow(id) {
    const a = await db
      .prepare("SELECT * FROM aso_apps WHERE id=?")
      .bind(id)
      .first();
    if (!a) throw new Error("Tracked app not found");
    return a;
  }

  async function addKeywords(id, keywords) {
    await appRow(id);
    const ins = db.prepare(
      "INSERT OR IGNORE INTO aso_keywords (app,keyword) VALUES (?,?)",
    );
    const words = new Set(
      keywords.map((term) => term.trim().toLowerCase()).filter(Boolean),
    );
    if (words.size) await db.batch([...words].map((k) => ins.bind(id, k)));
    return { ok: true };
  }
  async function removeKeyword(id, keyword) {
    const result = await db
      .prepare("DELETE FROM aso_keywords WHERE app=? AND keyword=?")
      .bind(id, keyword.toLowerCase())
      .run();
    return result.meta.changes > 0;
  }

  async function listTracked() {
    const apps = await db
      .prepare("SELECT * FROM aso_apps ORDER BY store,title")
      .all();
    const ranks = await db
      .prepare(
        `WITH history AS (
      SELECT app,keyword,rank,checked_at,row_number() OVER (PARTITION BY app,keyword ORDER BY checked_at DESC,rowid DESC) AS seq FROM aso_ranks
    )
    SELECT k.app,k.keyword,h.rank,h.checked_at FROM aso_keywords k
    LEFT JOIN history h ON h.app=k.app AND h.keyword=k.keyword AND h.seq<=30
    ORDER BY k.app,k.keyword,h.seq DESC`,
      )
      .all();
    const groups = new Map();
    for (const row of ranks.results) {
      if (!groups.has(row.app)) groups.set(row.app, new Map());
      const byKeyword = groups.get(row.app);
      if (!byKeyword.has(row.keyword)) byKeyword.set(row.keyword, []);
      if (row.checked_at)
        byKeyword
          .get(row.keyword)
          .push({ rank: row.rank, checked_at: row.checked_at });
    }
    return apps.results.map((a) => ({
      ...a,
      keywords: Array.from(groups.get(a.id) ?? [], ([keyword, history]) => ({
        keyword,
        rank: history.at(-1)?.rank ?? null,
        previous: history.at(-2)?.rank ?? null,
        checkedAt: history.at(-1)?.checked_at ?? null,
        history,
      })),
    }));
  }

  async function checkRanks(id, terms) {
    const a = await appRow(id);
    const kws = await db
      .prepare("SELECT keyword FROM aso_keywords WHERE app=? ORDER BY keyword")
      .bind(id)
      .all();
    const results = [];
    for (const { keyword } of kws.results) {
      if (terms && !terms.includes(keyword)) continue;
      try {
        const rank = await rankOf(
          a.store,
          a.app_id,
          keyword,
          a.country,
          a.lang,
        );
        // The owner may have removed the keyword while the store request was in flight.
        await db
          .prepare(
            `INSERT INTO aso_ranks (app,keyword,rank)
          SELECT app,keyword,? FROM aso_keywords WHERE app=? AND keyword=?`,
          )
          .bind(rank, a.id, keyword)
          .run();
        results.push({ keyword, rank });
      } catch {
        results.push({
          keyword,
          error: "The store did not respond. Retry this keyword later.",
        });
      }
    }
    return { app: a.title, store: a.store, country: a.country, results };
  }

  async function dailyChecks() {
    // Limit each cron invocation and retry failed keywords after an hour.
    const due = await db
      .prepare(
        `UPDATE aso_keywords SET last_attempt=unixepoch() WHERE rowid IN (
      SELECT k.rowid FROM aso_keywords k WHERE coalesce(k.last_attempt,0)<unixepoch('now','-1 hour')
      AND NOT EXISTS (SELECT 1 FROM aso_ranks r WHERE r.app=k.app AND r.keyword=k.keyword AND r.checked_at>=datetime('now','-23 hours'))
      ORDER BY coalesce(k.last_attempt,0),k.rowid LIMIT 6) RETURNING app,keyword`,
      )
      .all();
    for (const id of new Set(due.results.map((row) => row.app))) {
      await checkRanks(
        id,
        due.results.filter((r) => r.app === id).map((r) => r.keyword),
      );
    }
  }
  return {
    trackApp,
    untrackApp,
    addKeywords,
    removeKeyword,
    listTracked,
    checkRanks,
    dailyChecks,
  };
}
