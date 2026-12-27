-- Tabelas de login, no formato da Better Auth (confira com: node scripts/esquema.ts).
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null);
create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);
create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);
create index "session_userId_idx" on "session" ("userId");
create index "account_userId_idx" on "account" ("userId");
create index "verification_identifier_idx" on "verification" ("identifier");

-- Um registro por treino, música, treino montado ou ajuste.
CREATE TABLE records (
  user_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  -- Ordem de chegada: cada aparelho pede só o que veio depois do último que viu.
  seq INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, id)
) WITHOUT ROWID;
CREATE UNIQUE INDEX records_seq ON records (user_id, seq);

CREATE TABLE invites (
  -- SHA-256 do código: o convite em si só aparece para quem criou.
  id TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  used INTEGER
);

-- Gasto com IA por mês, em milionésimos de dólar.
CREATE TABLE ai_usage (
  month TEXT PRIMARY KEY,
  spent INTEGER NOT NULL
);
