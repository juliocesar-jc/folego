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

## 3. Ligar o coach com IA (opcional, pago)

1. No [Claude Console](https://platform.claude.com), crie um espaço de trabalho só para o Fôlego e defina nele um limite de gasto.
2. Compre créditos e crie uma chave de API nesse espaço.
3. Guarde a chave:

```bash
npm run configurar -- ia
```

4. No app, abra Ajustes, "Coach com IA" e ligue. O app também para em US$ 10 por mês.

Só a sua conta usa a IA. O modelo é o Claude Opus 5.6, que exige retenção dos pedidos por 30 dias pela Anthropic.

### Usar a IA só neste computador, sem publicar

Com os passos 1 e 2 feitos, guarde a chave aqui. Ela não aparece na tela e fica em `.dev.vars`, que o Git ignora:

```bash
npm run configurar -- ia-local
```

Depois rode `npm run dev` e abra "Pergunte ao coach". Não precisa de conta Google nem de Cloudflare. O limite de US$ 10 por mês vale aqui também, em um contador separado do da versão publicada. Esse modo só existe no `npm run dev` e só responde a páginas abertas neste computador.

Sem a IA, "Pergunte ao coach" continua respondendo com trechos das lições.

## 4. Procurar vídeos dentro do app (opcional, grátis)

As músicas mais conhecidas já vêm com o vídeo original ou com alguém tocando no seu instrumento. Para procurar os outros sem sair do app:

1. No [Google Cloud](https://console.cloud.google.com/apis/library/youtube.googleapis.com), ative a "YouTube Data API v3".
2. Crie uma chave de API e restrinja a chave a essa API.
3. Guarde a chave:

```bash
npm run configurar -- videos
```

A cota grátis é de 100 buscas por dia, e o app para em 90. Sem a chave, o botão abre a busca no site do YouTube e você cola o link.

## 5. Antes de convidar alguém

- Revise `src/screens/Legal.tsx` com quem entenda de direito e inclua um contato seu.
- Decida se as músicas importadas pelos convidados devem ficar no servidor.
- Crie o link em Ajustes, "Convidar alguém".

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
- `npm run test:e2e`: o app no navegador, com som sintético no lugar do microfone e Google e Anthropic simulados. Exige `npx playwright install --with-deps chromium webkit`.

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
