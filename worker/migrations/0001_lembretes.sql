CREATE TABLE devices (
  -- SHA-256 do segredo do aparelho: o segredo em si nunca é guardado.
  id TEXT PRIMARY KEY,
  origin TEXT NOT NULL,
  subscription TEXT NOT NULL,
  state TEXT NOT NULL,
  last_day TEXT,
  last_summary TEXT,
  ignored INTEGER NOT NULL DEFAULT 0,
  snooze_day TEXT,
  last_test INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
