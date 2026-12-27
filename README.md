# Fôlego

Um coach para aprender gaita, flauta doce e escaleta. O plano completo está em [SPEC.md](SPEC.md).

Lições do zero ao avançado, biblioteca de músicas, busca por músicas do mundo todo, leitura de partitura por foto, treino diário, progresso, lembretes, conta, amigos e coach com IA. A conta, os amigos e a IA só aparecem depois de configurados.

## Usar no computador

```bash
npm install
npm run dev
```

Funcionam as lições, as músicas, os treinos e o progresso. Lembretes, conta, amigos e IA precisam do app publicado.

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

## 4. Antes de convidar alguém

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
- `npm run test:e2e`: o app no navegador, com som sintético no lugar do microfone e Google e Anthropic simulados. Exige `npx playwright install --with-deps chromium`.

`node tests/bench/sopro.ts` mede a flauta e a escaleta, e `node tests/bench/run.ts` mede a gaita, e `node tests/bench/acordes.ts` mede os acordes, em salas com ruído, microfone sem graves e furo vizinho vazando.

Som sintético não substitui instrumento de verdade: cada etapa só é aprovada depois do teste com os instrumentos.

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `src/content` | Lições, exercícios e músicas |
| `src/coach` | Montagem do treino, revisão, progresso e correções |
| `src/practice` | Exercícios: seguir a tablatura, ritmo e treino silencioso |
| `src/audio` | Microfone, reconhecimento das notas, metrônomo e acompanhamento |
| `src/music` | Notas, afinação das gaitas e estrutura das músicas |
| `src/import`, `src/library` | Leitura de arquivos, editor, transcrição e índice de músicas |
| `src/omr` | Leitura de partitura por foto, no próprio aparelho |
| `src/social` | Amigos e conquistas |
| `src/store` | Dados guardados no aparelho e sincronização |
| `src/screens`, `src/components` | Telas e gaita 3D |
| `worker`, `shared` | Servidor: lembretes, conta, sincronização, amigos e IA |

## Músicas

- O catálogo tocável só tem obras tradicionais ou de autores em domínio público, com a origem em cada uma.
- `public/catalogo.tsv` é o índice da busca: nome, artista, autor e ano, vindos do Wikidata (CC0), sem nenhuma nota. Para refazer, rode `node scripts/catalogo/gerar.mjs`.
- O que cada pessoa importa fica só na biblioteca dela. Não envie esses arquivos para o repositório.

## Visual

- `src/styles.css`: cores, letras e formas. Há duas superfícies, papel (páginas) e veludo (destaques e telas de tocar), e cada cor tem o mesmo nome nas duas.
- `src/three/harp.ts`: modelo 3D da gaita, usado no app e nas imagens.
- `scripts/arte/`: gera as imagens dos instrumentos em `src/assets`. Com o `npm run dev` aberto, rode `node scripts/arte/fotografar.mjs`.
- `src/components/SongCover.tsx`: desenha a capa de cada música a partir das primeiras notas dela.
