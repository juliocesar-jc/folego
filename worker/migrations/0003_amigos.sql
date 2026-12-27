-- Amigos: só existe para quem criou um apelido.
CREATE TABLE social_profiles (
  user_id TEXT PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  -- O que os amigos veem no lugar da conta.
  pid TEXT NOT NULL UNIQUE,
  nick TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  since INTEGER NOT NULL,
  share INTEGER NOT NULL DEFAULT 1,
  week TEXT,
  days INTEGER NOT NULL DEFAULT 0,
  goal INTEGER NOT NULL DEFAULT 5,
  closed INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

-- Amizade são duas linhas "friend", uma para cada lado. Pedido e bloqueio, uma só.
CREATE TABLE social_links (
  from_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('asked', 'friend', 'blocked')),
  PRIMARY KEY (from_id, to_id)
) WITHOUT ROWID;
CREATE INDEX social_links_to ON social_links (to_id, state);

CREATE TABLE social_posts (
  user_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  value INTEGER NOT NULL,
  at INTEGER NOT NULL,
  id TEXT NOT NULL UNIQUE,
  PRIMARY KEY (user_id, kind, ref, value)
) WITHOUT ROWID;
CREATE INDEX social_posts_at ON social_posts (user_id, at);

CREATE TABLE social_claps (
  post_id TEXT NOT NULL REFERENCES social_posts (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
) WITHOUT ROWID;
CREATE INDEX social_claps_user ON social_claps (user_id);

CREATE TABLE social_reports (
  id TEXT PRIMARY KEY,
  by_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  about_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;
