-- Quem confirmou a idade e aceitou os textos, e qual versão deles.
CREATE TABLE agreements (
  user_id TEXT PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  version TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;

-- Canal da LGPD e de direitos autorais. Funciona sem conta; o e-mail só existe se a pessoa quiser resposta.
CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  reply TEXT
) WITHOUT ROWID;
CREATE INDEX contacts_at ON contacts (at);

-- Quantos recados cada endereço mandou no dia. `who` é um resumo que muda todo dia; `*` é a soma de todos.
CREATE TABLE contact_quota (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  used INTEGER NOT NULL,
  PRIMARY KEY (day, who)
) WITHOUT ROWID;

-- Denúncias. Sem ligação com a tabela de contas: apagar a conta não pode apagar a prova.
CREATE TABLE social_cases (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  by_id TEXT NOT NULL,
  about_id TEXT NOT NULL,
  -- Resumo do e-mail misturado com um segredo: reconhece a conta se ela for criada de novo.
  about_key TEXT NOT NULL,
  nick TEXT NOT NULL,
  reason TEXT NOT NULL,
  -- As últimas mensagens entre os dois, só quando a denúncia é sobre elas.
  messages TEXT NOT NULL DEFAULT '[]'
) WITHOUT ROWID;
CREATE INDEX social_cases_at ON social_cases (at);

-- Quem teve o perfil fechado não abre outro apagando a conta.
CREATE TABLE social_bans (
  who TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;
-- O mesmo resumo de `about_key`: alcança quem apagou a conta e entrou de novo.
ALTER TABLE social_profiles ADD COLUMN person_key TEXT;
