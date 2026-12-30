# Fôlego

Um coach para aprender gaita, flauta doce e escaleta. O plano completo está em [SPEC.md](SPEC.md).

Lições do zero ao avançado, biblioteca de músicas, busca por músicas do mundo todo, leitura de partitura por foto, treino diário, progresso, lembretes, conta, amigos e coach com IA. A conta, os amigos e a IA só aparecem depois de configurados.

## Usar no computador

```bash
npm install
npm run dev
```

Funcionam as lições, as músicas, os treinos e o progresso. Lembretes, conta e amigos precisam do app publicado. A IA pode funcionar antes, só neste computador (passo 3).

## 1. Publicar

O navegador do celular só libera o microfone em HTTPS. O plano gratuito da Cloudflare basta para começar.

```bash
npx wrangler login
npm run publicar
```

Na primeira vez, o comando também cria o banco e a chave dos lembretes. O endereço termina em `workers.dev` e é público. Sem conta, treinos e resultados ficam só no aparelho.

Rode `npm run publicar` de novo a cada versão nova.

## 2. Ligar a conta

1. No [Google Cloud](https://console.cloud.google.com/auth/clients), crie um projeto e preencha a tela de consentimento, com público externo.
2. Enquanto o projeto estiver em teste, inclua como usuário de teste o seu e-mail e o de cada convidado.
3. Crie um cliente OAuth do tipo "Aplicativo da Web". Em "URIs de redirecionamento autorizados", coloque o seu endereço seguido de `/api/auth/callback/google`:

   `https://SEU-ENDERECO.workers.dev/api/auth/callback/google`
4. Guarde as chaves. O comando pede uma por vez e envia direto para o cofre da Cloudflare:

```bash
npm run configurar -- conta
```

Se o primeiro login falhar, tente de novo. Se continuar, veja o erro com `npx wrangler tail`: o plano gratuito limita o processamento de cada pedido, e isso só dá para medir publicado.

Só o e-mail que você informar entra sem convite. O cartão "Conta" aparece em Ajustes, e a parte de amigos passa a funcionar.

## 3. IA do coach

Não há o que configurar nem o que pagar. A IA roda no aparelho de quem usa: em "Pergunte ao coach" ou em Ajustes, a pessoa toca em "Baixar a IA" e baixa cerca de 47 MB, uma vez só. Ela compara a pergunta com as lições e escolhe qual mostrar; a resposta é sempre o texto da lição. Nada do que se digita sai do aparelho, e funciona sem internet.

Quem muda uma lição, uma frase de `src/coach/phrases.ts` ou uma linha de `src/coach/elsewhere.ts` precisa refazer os números das frases:

```bash
node scripts/coach/vetores.mjs
```

## 4. Procurar vídeos dentro do app (opcional, grátis)

As músicas mais conhecidas já vêm com o vídeo original ou com alguém tocando no seu instrumento. Para procurar os outros sem sair do app:

1. No [Google Cloud](https://console.cloud.google.com/apis/library/youtube.googleapis.com), ative a "YouTube Data API v3".
2. Crie uma chave de API e restrinja a chave a essa API.
3. Guarde a chave:

```bash
npm run configurar -- videos
```

A cota grátis é de 100 buscas por dia, e o app para em 90. Sem a chave, o botão abre a busca no site do YouTube e você cola o link.

## 5. Abrir para outras pessoas

Sem fazer nada, só entra quem recebe um convite seu, criado em Ajustes. Para deixar qualquer pessoa com 18 anos ou mais criar conta:

1. No [Google Cloud, Público-alvo](https://console.cloud.google.com/auth/audience), publique o app ("Em produção"). Em modo de teste, só entram os e-mails da sua lista.
2. Leia Privacidade e Termos no app. O texto foi conferido com a lei e com o código, mas não substitui um advogado.
3. Rode o comando. Ele pede o nome que vai aparecer como responsável pelos dados, porque a lei exige:

```bash
npm run configurar -- abrir
```

Para voltar a exigir convite, rode `npm run configurar -- fechar`. Quem já tem conta continua.

Cabem 300 contas, por causa do plano grátis da Cloudflare. Recados e denúncias chegam em Ajustes, no cartão "Conta", link "Recados": pedidos sobre dados têm prazo de 15 dias. Para ser avisado no celular, ligue os lembretes e, em Amigos, "Meu perfil", o aviso de mensagem. O registro do tratamento de dados está em [docs/dados-pessoais.md](docs/dados-pessoais.md).

## 6. Cópia do banco

A Cloudflare já guarda as últimas mudanças por 7 dias. Para ter uma cópia sua, rode de vez em quando, principalmente antes de publicar uma versão com mudança no banco:

```bash
npm run copia
```

Ela vai para a pasta `folego-copias`, na sua pasta pessoal, fora do projeto. **Tem nomes, e-mails e mensagens das pessoas:** não envie a ninguém nem ponha no GitHub. `npm run copia` e `npm run publicar` apagam as cópias com mais de 30 dias, que é o prazo prometido em Privacidade. Se você não for rodar nenhum dos dois, apague à mão.

Para voltar a uma hora dos últimos 7 dias, rode antes `npm run copia`, porque a volta substitui o banco atual. Depois: `npx wrangler d1 time-travel restore folego --timestamp=2026-12-29T12:00:00Z`. Nos dois casos, o que foi apagado depois volta: siga [docs/dados-pessoais.md](docs/dados-pessoais.md).

Para usar a cópia, crie um banco vazio, carregue o arquivo nele e troque o `database_id` em `wrangler.jsonc` pelo que o primeiro comando mostrar. Depois, publique:

```bash
npx wrangler d1 create folego-volta
npx wrangler d1 execute folego-volta --remote --file ~/folego-copias/NOME-DO-ARQUIVO.sql
```

## 7. Quando algo quebra

O app conta sozinho os defeitos, sem dizer com quem aconteceram. Eles aparecem em Ajustes, cartão "Conta", link "Recados". Os do servidor também ficam por alguns dias no painel da Cloudflare, em Workers, "folego", Logs.

## Testes

```bash
npm run check
npm test
npm run test:e2e
```

- `npm run check`: tipos do app, do servidor e do service worker.
- `npm test`: músicas, importação, regras do coach, ritmo, reconhecimento com som sintético, lembretes, conta e limite de gasto da IA.
- `npx playwright test visual`: compara 12 telas com a foto aprovada em `tests/e2e/fotos`. Se a mudança foi de propósito, olhe as telas e rode com `--update-snapshots`.
- `npx playwright test --project=safari`: abre as telas no motor do Safari. Exige `npx playwright install --with-deps webkit`.
- `npm run test:e2e`: o app no navegador, com som sintético no lugar do microfone e Google simulado. Exige `npx playwright install --with-deps chromium webkit`.

`node tests/bench/sopro.ts` mede a flauta e a escaleta, `node tests/bench/run.ts` mede a gaita e `node tests/bench/acordes.ts` mede os acordes, em salas com ruído, microfone sem graves e furo vizinho vazando. `node tests/bench/entrada.ts` mede em quanto tempo o app percebe que uma nota começou, e `node tests/bench/repetida.ts`, se ele separa notas iguais seguidas.

O GitHub roda tudo isso, menos as medições de `tests/bench`, a cada envio: veja `.github/workflows/testes.yml`.

Som sintético não substitui instrumento de verdade: cada etapa só é aprovada depois do teste com os instrumentos.

## Onde fica cada coisa

Para continuar o projeto, comece pelo [HANDOFF.md](HANDOFF.md): o que falta, as próximas etapas e como manter o design.

| Pasta | Conteúdo |
|---|---|
| `src/content` | 283 lições, 15 trilhas por tema, exercícios e músicas |
| `src/coach` | Montagem do treino, revisão, progresso e correções |
| `src/practice` | Exercícios: seguir a tablatura, ritmo e treino silencioso |
| `src/audio` | Microfone, reconhecimento das notas, som dos instrumentos, banda e avisos |
| `src/recital` | Recital e cartaz |
| `src/jam` | Improvisar: banda sem fim, pergunta e resposta |
| `src/lab` | Laboratório do som: bend, vibrato e articulação |
| `src/atlas`, `src/reading` | Notas e escalas; leitura à primeira vista |
| `src/music` | Notas, afinação das gaitas e estrutura das músicas |
| `src/import`, `src/library` | Leitura de arquivos, editor, transcrição e índice de músicas |
| `src/omr` | Leitura de partitura por foto, no próprio aparelho |
| `src/social` | Amigos, conquistas e mensagens |
| `src/store` | Dados guardados no aparelho e sincronização |
| `src/screens`, `src/components` | Telas e gaita 3D |
| `worker`, `shared` | Servidor: lembretes, conta, sincronização, amigos e IA |

## Músicas

- `src/content/songs.ts` tem as músicas conferidas uma a uma. `public/acervo` tem outras 15 mil, de partituras abertas; veja [como ele é feito](scripts/acervo/LEIA.md).
- As transcrições brasileiras de `scripts/acervo/brasileiras.abc` vêm de livros de 1911, 1914 e 1928 em domínio público, com a página em cada música.
- Só entram obras tradicionais ou de autores em domínio público, com a origem em cada uma.
- `public/tablaturas.tsv` lista páginas de tablatura em outros sites: só nome e endereço.
- `public/catalogo.tsv` é o índice da busca: nome, artista, autor e ano, vindos do Wikidata (CC0), sem nenhuma nota. Para refazer, rode `node scripts/catalogo/gerar.mjs`.
- O que cada pessoa importa fica só na biblioteca dela. Não envie esses arquivos para o repositório.

## Visual

- [DESIGN.md](DESIGN.md) descreve a direção visual, e `src/styles.css` guarda cores, letras e formas.
- `src/three/`: palco 3D, mãos e instrumentos. Os modelos ficam em `src/assets/modelos`.
- `scripts/arte/`: gera os modelos e as fotos dos instrumentos no Blender; veja [como](scripts/arte/LEIA.md).
- `scripts/capas/`: escolhe as obras de museu das capas e prepara as imagens. `src/components/SongCover.tsx` mostra a capa.
- `scripts/som/`: monta os sons a partir das gravações livres; veja [como](scripts/som/LEIA.md).
- `scripts/telas/`: fotografa as telas para conferir o visual.
- `scripts/videos/`: monta a lista de vídeos das músicas.

## Créditos

| O quê | Fonte | Licença |
|---|---|---|
| Letra Mona Sans | [GitHub](https://github.com/github/mona-sans) | OFL 1.1 |
| Letra Archivo, nas gravações dos instrumentos | [Omnibus-Type](https://github.com/Omnibus-Type/Archivo) | OFL 1.1 |
| Ícones | [Phosphor](https://phosphoricons.com) | MIT |
| Mãos em 3D | [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) | MIT, © 2019 Amazon |
| Luz de estúdio | [Poly Haven](https://polyhaven.com) | CC0 |
| Partituras do acervo | [PDMX](https://zenodo.org/records/15571083), [OpenScore Lieder](https://github.com/OpenScore/Lieder), [Open Hymnal](http://openhymnal.org/), [livros de John Chambers](http://trillian.mit.edu/~jc/music/book/), [Mutopia](https://www.mutopiaproject.org), [Wikimedia Commons](https://commons.wikimedia.org) | Domínio público, CC0 ou CC BY, com o crédito na origem da música |
| Capas | [National Gallery of Art](https://www.nga.gov), [The Met](https://www.metmuseum.org), [Cleveland Museum of Art](https://www.clevelandart.org), [Wikimedia Commons](https://commons.wikimedia.org) e outros acervos, com a ficha na página de cada música | Domínio público ou licença aberta |
| Endereços dos vídeos | [Wikidata](https://www.wikidata.org/wiki/Property:P1651) e [MusicBrainz](https://musicbrainz.org/doc/About/Data_License) | CC0. Os vídeos são dos canais e tocam pelo YouTube |
