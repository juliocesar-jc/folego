-- Mensagens entre dois amigos. Somem quando a amizade acaba ou depois de um ano.
CREATE TABLE social_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  -- Criada no aparelho: mandar de novo depois de uma queda de internet não repete a mensagem.
  key TEXT NOT NULL,
  text TEXT NOT NULL,
  song TEXT,
  at INTEGER NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  UNIQUE (from_id, key)
);
CREATE INDEX social_messages_pair ON social_messages (from_id, to_id, id);
CREATE INDEX social_messages_new ON social_messages (to_id, from_id, read);
CREATE INDEX social_messages_recent ON social_messages (from_id, at);

-- Hora do último aviso de mensagem de from_id para to_id. Volta a zero quando a conversa é aberta.
ALTER TABLE social_links ADD COLUMN told INTEGER NOT NULL DEFAULT 0;

-- Só preenchido quando a pessoa pede aviso de mensagem neste aparelho.
ALTER TABLE devices ADD COLUMN user_id TEXT;
CREATE INDEX devices_user ON devices (user_id);
