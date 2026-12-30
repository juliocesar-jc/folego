# Handoff do Fôlego

Atualizado em 29/12/2026. Serve para retomar o projeto em outra sessão, com outra pessoa ou outra IA, sem perder o que já foi decidido.

**Onde está:** as etapas 0 a 17 da [SPEC.md](SPEC.md) estão construídas. O que falta é provar com instrumento, celular e contas de verdade.

**Leia nesta ordem:** este arquivo, [DESIGN.md](DESIGN.md) (como tem de parecer), [SPEC.md](SPEC.md) (o que foi decidido e por quê) e [README.md](README.md) (como rodar, publicar e configurar).

## 1. O que falta e depende do dono

| Item | O que destrava |
|---|---|
| Tocar uma semana com a gaita nos modos com ritmo | Saber se a pontuação é justa. É o critério de aprovação da etapa 1 |
| Testar flauta e escaleta, e contar as teclas da escaleta (32 ou 37) | Aprovar a etapa 3 |
| Testar no celular: 3D, atraso do som, lembrete, foto de partitura | Saber se o app funciona fora do computador |
| Convidar o amigo: usuário de teste no Google e link de convite em Ajustes. O login já funciona | Provar Amigos e mensagens com duas contas reais |
| Abrir de vez: `npm run configurar -- abrir`, com o nome que vai aparecer, e a tela do Google em "Em produção". O passo a passo está no README, seção 5 | Qualquer adulto criar conta |
| Consultar a marca "Fôlego" no INPI e escolher a licença do código. Se o app crescer, um advogado ler os textos | Crescer sem surpresa |

## 2. Fraquezas conhecidas

| Fraqueza | Onde mexer |
|---|---|
| Tudo foi conferido com som sintético. A agulha do afinador e a subida de andamento são as que mais dependem do microfone de verdade | `src/screens/Tuner.tsx`, `src/practice/Climb.tsx` |
| O 3D não foi medido em celular. Ele tem três níveis de qualidade e desce sozinho, mas só há contagem de triângulos e texturas | `src/three/`, `tests/quality3d.test.ts` |
| Na escaleta, a mão fica translúcida só onde cobre a tecla que soa, que aparece inteira e com o nome. As vizinhas continuam atrás dos dedos, como em uma mão de verdade | `src/three/veil.ts`, `src/three/PlayerHand.tsx` |
| Na flauta, de cima não se vê qual dos dois furinhos ficou livre no meio furo. O anel tracejado e a legenda dizem | `src/three/`, `src/components/InstrumentView.tsx` |
| O atraso entre tocar e o app perceber (33 a 100 ms com som sintético) é descontado por um valor médio. Microfone de verdade pode pedir outro | `LATENCY` em `src/practice/rhythm.ts`, `tests/bench/entrada.ts` |
| O laboratório nunca ouviu um bend de verdade: só som sintético. O alvo é o Lá em 440, e gaita com outra afinação aparece alguns centésimos fora | `src/lab/`, `tests/lab.test.ts` |
| Na flauta, onda só de volume não conta como vibrato, porque duas notas longas reais eram confundidas com ele. Um vibrato muito raso pode passar em branco | `src/lab/vibrato.ts` |
| Ninguém ouviu ainda as levadas de baião, samba, reggae, blues lento e balada. O volume foi medido e está na faixa das outras | `src/audio/band.ts`, `scripts/som/medir.mjs` |
| O volume e a dureza dos três instrumentos foram igualados por medida (LUFS e faixa de 2 a 6 kHz), depois que o dono achou a gaita estridente no fone. Falta o ouvido dele confirmar | `SOFTEN` em `src/audio/synth.ts`, `scripts/som/igualar.mjs` |
| Improvisar sem fone: o app desconta a banda do que o microfone ouve. Medido só em simulação. Os dois primeiros segundos servem para aprender o volume da sala, e uma nota longa igual à que a banda repete ainda pode sumir, sobretudo com a banda alta | `src/audio/leak.ts`, `tests/leak.test.ts` |
| A causa da contagem que parou uma vez continua desconhecida. Agora a tela vigia a contagem: recomeça sozinha uma vez e, se repetir, mostra um aviso com "Tentar de novo". Vale para Improvisar, Pergunta e resposta, ritmo e lições com base | `src/jam/watch.ts`, `keepAlive` em `src/audio/context.ts` |
| A IA do coach roda no navegador e só escolhe a lição: a resposta é sempre o texto dela. Em 102 perguntas novas, a lição certa veio em primeiro em 69 e entre as três primeiras em 84. De 48 sem resposta no app, 12 receberam uma lição mesmo assim. As perguntas foram escritas por IA, e o tempo não foi medido em celular | `src/coach/`, `scripts/coach/`, `public/coach/` |
| Na leitura no tempo, as semicolcheias do nível 5 são o ponto mais arriscado com som real | `src/reading/` |
| Cortes, batidas e deslizes na flauta doce vêm de fontes de tin whistle | `src/content/temas/flauta.ts` |
| Transcrição do canto: cerca de 66% de acordo com músicos treinados em gravações que não foram usadas no ajuste. Os próprios músicos concordam entre si em 71%. O editor marca as notas duvidosas, mas só pega um terço dos erros | `src/audio/melody.ts`, `tests/bench/vozes.ts` |
| Vídeos: os 5.960 links foram conferidos de novo em 29/12/2026 (no ar, mesmo título e canal), mas ninguém assistiu a todos | "Trocar vídeo" na página da música; `scripts/videos/` |
| Muitas músicas brasileiras novas são curtas, e alguns andamentos são estimados. Há dúvida de ritmo em "Poesia e Amor" (compasso 27) e "O Pica-Pau" | `scripts/acervo/brasileiras.abc` |
| Nazareth, Callado e Carlos Gomes têm poucas músicas; Anacleto de Medeiros, Patápio Silva e Marcelo Tupinambá, nenhuma | `scripts/acervo/brasileiras.abc` |
| Lembretes: o plano grátis dá 10 ms de processamento por volta, e cada envio gasta cerca de 1,6 ms medidos neste computador. Se muita gente escolher a mesma hora, parte recebe nas voltas seguintes, de 5 em 5 minutos, ou só no dia seguinte. Não foi medido na Cloudflare | `PER_TURN` em `worker/push.ts` |
| O som no iPhone em modo silencioso foi corrigido pela documentação, sem aparelho para provar | `soundFor` em `src/audio/context.ts` |
| A cópia do banco depende de alguém rodar `npm run copia`. Restaurar foi testado só com o banco local | `scripts/copia.mjs` |
| O iPhone só foi testado no motor do Safari, no GitHub, sem microfone | `tests/e2e/safari.spec.ts` |
| Depois de um som de aviso, o microfone fica surdo por até um segundo. Código que espera silêncio logo depois pode confundir as duas coisas | `src/audio/cues.ts`, veja como `src/practice/Choices.tsx` resolve |

## 3. Próximos passos

As etapas 9 a 17 foram construídas e estão descritas na [SPEC.md](SPEC.md). O próximo passo não é mais função: é uso.

1. **Uma semana com a gaita.** Anote onde o app disse que você errou e você discorda. Esse é o material mais valioso para o próximo ajuste.
2. **Publicar e abrir no celular.** Mede de uma vez o 3D, o atraso do som, o lembrete e o iPhone.
3. **Ajustar com o que aparecer.** Só depois vale criar função nova.

### Ideias para depois do uso

A lista completa está em [docs/ideias.md](docs/ideias.md). Além dela:

- Base para improvisar em mais estilos, com a banda que já existe.
- Mais autores brasileiros em domínio público, sempre com fonte conferida.
- Mais vídeos de flauta e escaleta.

### Fora, por decisão ou por lei

Lojas de aplicativos, pagamentos, ranking, conversa em grupo e envio de foto ou áudio entre amigos. Notas de músicas protegidas dentro do app e cópia automática de sites de tablatura: quem traz a melodia é a pessoa.

## 4. Como manter o design

O dono recusou várias versões por parecerem amadoras. O que foi aprovado: os modelos 3D e as capas de museu. O que ele quer sentir ao abrir: "caralho".

### Antes de desenhar uma tela

1. Escreva em uma frase o que a pessoa veio fazer nela. Isso é o maior elemento da tela.
2. Escolha **uma** peça de abertura que já existe: vitrine, objeto, capa ou medalhas. Uma tela só com texto e botões está errada.
3. Use as peças prontas antes de criar outra.
4. Gaste o destaque uma vez: no botão principal ou no próximo passo.
5. Escreva a tela vazia, a de erro e a de carregamento junto com a cheia.

### Peças prontas

| Preciso de | Use | Arquivo |
|---|---|---|
| Instrumento em destaque, que gira | `<Showcase of view>` | `src/components/Showcase.tsx` |
| Instrumento parado | `<Scene>` ou `<Photo>` | `src/components/Photo.tsx` |
| Objeto 3D no lugar de um ícone | `<Prop of size>` | `src/components/Prop.tsx` |
| Capa de música | `<SongCover>`; sem notas no app, `<Sleeve>` | `src/components/SongCover.tsx` |
| Pintar o app com a cor da obra | `useRoom(ground)` | `src/components/room.ts` |
| Nota de 0 a 100 | `<Ring>` | `src/components/Ring.tsx` |
| Fileira que corre de lado | `<Rail>` | `src/components/Rail.tsx` |
| Tela vazia | `<Blank>` | `src/components/Blank.tsx` |
| Cada compasso com a sua precisão | `<SongMap>` | `src/components/SongMap.tsx` |
| Duas gravações na mesma linha do tempo | `<BeforeAfter>` | `src/components/BeforeAfter.tsx` |
| Pauta desenhada na parede | `<Notation>` | `src/components/Notation.tsx` |
| Como foi o dia e um recado | `<DayNote day ask>` | `src/components/DayNote.tsx` |
| Folha de papel | Peça direto no `body` e `@page` com nome, como em `<SongPrint>` | `src/components/SongPrint.tsx` |
| Medir uma técnica dentro de outra tela | `<TechniqueCheck kind mic inst onDone>`; nas lições, uma linha em `src/content/lab.ts` | `src/lab/TechniqueCheck.tsx` |
| Banda sem fim | `new JamBand(...)` | `src/jam/loop.ts` |
| Som de aviso | `cue('certo')` | `src/audio/cues.ts` |
| Dica | `<Tip>`, nunca o atributo `title` | `src/components/Tip.tsx` |
| Ícone de ação | `<Icon>` | `src/components/Icon.tsx` |

### Regras que não estão no código

- Cor sempre por variável: `--wall`, `--wall-up`, `--accent`, `--cta`, `--ink`, `--ink-2`. Veja a tela nas **três salas** e dentro de uma música, em que a parede muda.
- Laranja, azul e amarelo são soprar, aspirar e nota. Nunca enfeite.
- Trocar de aba é corte seco. Qualquer dissolução volta a parecer uma piscada, e isso já foi reclamado mais de uma vez.
- Sombra só embaixo de objeto. Painel não tem borda nem sombra.
- Tela de tocar é lida a um metro, com o celular deitado: nota grande e nada além do necessário.
- Texto em português, curto, dizendo o que aconteceu ou o que fazer.
- Nenhuma marca real nos instrumentos.
- O 3D só desenha quando algo muda. O que se mexe usa `useTick`, de `src/three/beat.tsx`, e não `useFrame`.

### Conferir com os olhos

Nada está pronto sem ser visto em imagem. Com o app aberto por `npm run dev`:

```bash
node scripts/telas/fotos.mjs 1440x900 gaita "~hoje" "musicas~musicas" "musica/saints~musica!"
```

```bash
node scripts/telas/fotos.mjs 390x844 flauta "~hoje-celular" "trilha~trilha-celular"
```

```bash
node scripts/telas/trocas.mjs
```

Para fotografar uma tela que escuta, como o afinador, ponha `TELAS_SOM=$PWD/tests/.audio/afinador.wav` antes do comando.

O primeiro e o segundo fotografam telas com treinos de exemplo, o terceiro filma as trocas de aba. As imagens vão para a pasta que o comando mostra. `scripts/telas/folha.mjs` põe o antes e o depois lado a lado.

Tamanhos obrigatórios: 1440x900, 390x844 e 844x390 (celular deitado), nos três instrumentos.

**Recuse a tela se:** serviria para qualquer outro app; tem mais de um destaque; tem cartão dentro de cartão; tem ícone em círculo colorido; a primeira dobra não mostra nenhuma peça; ou você precisa explicar por que ela é bonita.

## 5. Receitas

**Música no catálogo:** `src/content/catalogue.ts`, com autor, origem e prova de domínio público. A capa é escolhida sozinha; para trocar, `HAND` em `src/library/artwork.ts`. Rode `npx vitest run tests/songs.test.ts tests/artwork.test.ts`.

**Muitas músicas:** [scripts/acervo/LEIA.md](scripts/acervo/LEIA.md). Mudou `public/acervo`, aumente `VERSION` em `src/library/acervo.ts`. Os ids nunca mudam: favoritas e recordes apontam para eles.

**Lição:** uma linha em `src/content/mais/{gaita,flauta,escaleta}.ts`, no formato de `make.ts`, com fonte. Técnica sem fonte confiável não entra.

**Exercício de ritmo:** `src/content/temas/ritmo.ts`. A melodia se escreve por grau e duração (`1:1.5 r:.5`) e vale para os três instrumentos. Rode `npx vitest run tests/ritmo*.test.ts`: confere compassos, notas e o som ouvido pelo app.

**Todo som novo** sai por `exit(context)`, de `src/audio/volume.ts`. Ligar direto na saída foge do controle de volume.

**Mudou lição ou frase do coach?** Rode `node scripts/coach/vetores.mjs`, que leva uns 5 minutos.

**Trilha por tema:** `src/content/temas/<instrumento>.ts`, com lições, exercícios e capa. Rode `npx vitest run tests/themes.test.ts`.

**Música transcrita de livro antigo:** `scripts/acervo/brasileiras.abc`, com livro, ano e página. Autor sem data de morte não entra. Aumente `VERSION` em `src/library/acervo.ts`.

**Vídeo de instrumento:** uma linha em `scripts/videos/curadoria.tsv` e a conferência em `scripts/videos/conferidos/oembed.tsv`. Depois `node scripts/videos/montar.mjs scripts/videos/conferidos`, e aumente o número em `VIDEOS`, em `src/library/videos.ts`.

**Som:** [scripts/som/LEIA.md](scripts/som/LEIA.md). Cada instrumento é um arquivo em `public/som/v1` mais a tabela `src/assets/som.json`. Só entra gravação com licença livre, e o crédito aparece em Ajustes, na tela Créditos.

**Capa ou obra nova:** [scripts/capas/LEIA.md](scripts/capas/LEIA.md).

**Objeto, medalha ou vitrine em 3D:** [scripts/arte/LEIA.md](scripts/arte/LEIA.md). O objeto novo entra também em `PropName` e `PIECE`, em `Prop.tsx`. A medalha entra em `src/coach/badges.ts` e em `scripts/arte/medalhas.mjs`.

**Tela nova:** arquivo em `src/screens`, endereço em `src/App.tsx`, navegação sempre por `go`, `swap` e `back` de `src/router.ts`. Acrescente a tela em `tests/e2e/telas.spec.ts` e `tests/e2e/acessibilidade.spec.ts`.

**Dado novo no progresso:** campo opcional, para os registros antigos continuarem valendo. O servidor guarda o registro inteiro e só confere o tamanho, em `shared/sync.ts`.

## 6. Ferramentas que ficam fora do repositório

Estavam em uma pasta temporária deste computador, que pode sumir. Para refazer:

| Ferramenta | Para quê | De onde |
|---|---|---|
| Blender 5.2.6 | Modelos, objetos, medalhas e vitrine | `https://download.blender.org/release/Blender5.2/blender-5.2.6-linux-x64.tar.xz` |
| `studio_small_09.hdr` | Luz das fotos 3D | [Poly Haven](https://polyhaven.com/a/studio_small_09), CC0 |
| Navegador de teste | Testes de tela e fotos | `npx playwright install --with-deps chromium` (pede a senha do computador) |
| Partituras de origem | Só para refazer o acervo inteiro | Endereços em `scripts/acervo/LEIA.md` |

O app, os testes de código e a publicação não dependem de nenhuma delas.

## 7. Terminar uma etapa

1. `npm run check`, `npm test` e `npm run test:e2e` limpos. O GitHub roda os três a cada envio, mais o motor do Safari.
   Se a mudança de visual foi de propósito, olhe as telas e refaça as fotos: `npx playwright test visual --update-snapshots`.
2. Fotos vistas nos três tamanhos e nas três salas.
3. Se mexeu no som ou no microfone, as medições de `tests/bench`.
4. `SPEC.md` com o que foi entregue e o que não foi conferido, `DESIGN.md` se nasceu uma peça nova, e este arquivo com a etapa riscada.
5. Commit em português, sem crédito a IA.
6. O dono testa com o instrumento. Só então a etapa está aprovada.

Som e voz sintéticos não provam que funciona com gente. Diga isso toda vez que for o caso.

## 8. Mensagem para retomar em uma sessão nova

> Leia HANDOFF.md, DESIGN.md e SPEC.md na pasta do projeto. Usei o app com o instrumento e aconteceu isto: (conte aqui). Ajuste a partir disso, siga a seção 4 do handoff e confira tudo em imagem e som antes de dizer que está pronto.
