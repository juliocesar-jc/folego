-- Quem foi olhado há mais tempo passa na frente: com muita gente no mesmo horário, ninguém fica sempre para depois.
ALTER TABLE devices ADD COLUMN looked_at INTEGER NOT NULL DEFAULT 0;

-- Erros do app, juntos por tipo. Sem nada que diga de quem é o aparelho.
CREATE TABLE app_errors (
  -- Resumo da mensagem e do lugar: o mesmo erro soma em vez de repetir.
  id TEXT PRIMARY KEY,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  times INTEGER NOT NULL DEFAULT 1,
  screen TEXT NOT NULL,
  message TEXT NOT NULL,
  stack TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX app_errors_last ON app_errors (last_at);
