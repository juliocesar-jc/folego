-- Busca de vídeos no YouTube. As regras da API só deixam guardar respostas por 30 dias.
CREATE TABLE video_searches (
  key TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  videos TEXT NOT NULL
);
CREATE INDEX video_searches_at ON video_searches (at);

-- Quantas buscas cada endereço fez no dia. `who` é um resumo que muda todo dia; `*` é a soma de todos.
CREATE TABLE video_quota (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  used INTEGER NOT NULL,
  PRIMARY KEY (day, who)
);
