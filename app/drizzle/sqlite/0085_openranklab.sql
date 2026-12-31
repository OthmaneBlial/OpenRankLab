CREATE TABLE lab_sessions (
  hash TEXT PRIMARY KEY NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX lab_sessions_expiry ON lab_sessions(expires);

CREATE TABLE lab_settings (
  name TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated INTEGER NOT NULL DEFAULT (unixepoch())
);

-- A single owner shares workspace selection and setup progress across devices.
CREATE TABLE lab_workspace (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  mode TEXT NOT NULL DEFAULT 'seo' CHECK(mode IN ('seo', 'aso')),
  onboarded INTEGER NOT NULL DEFAULT 0,
  selected_app INTEGER,
  theme TEXT NOT NULL DEFAULT 'system' CHECK(theme IN ('system', 'dark', 'light'))
);
INSERT INTO lab_workspace (id) VALUES (1);

-- Chunked bodies keep audit payloads under D1's per-row limit.
CREATE TABLE lab_objects (
  key TEXT NOT NULL,
  part INTEGER NOT NULL,
  body BLOB NOT NULL,
  metadata TEXT NOT NULL,
  PRIMARY KEY(key,part)
) WITHOUT ROWID;

CREATE TABLE aso_apps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store TEXT NOT NULL CHECK(store IN ('android','ios')),
  app_id TEXT NOT NULL,
  country TEXT NOT NULL,
  lang TEXT NOT NULL,
  title TEXT, icon TEXT, developer TEXT,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(store,app_id,country)
);
CREATE TABLE aso_keywords (
  app INTEGER NOT NULL REFERENCES aso_apps(id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_attempt INTEGER,
  PRIMARY KEY(app,keyword)
);
CREATE TABLE aso_ranks (
  app INTEGER NOT NULL REFERENCES aso_apps(id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  rank INTEGER,
  checked_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX aso_ranks_by_kw ON aso_ranks(app,keyword,checked_at);
