# O som do Fôlego

Os instrumentos, a banda, os sinais e a plateia são gravações abertas, tratadas e juntadas em um arquivo por banco (`public/som/v1/*.mp3`). A tabela com o lugar de cada nota fica em `src/assets/som.json`.

## Refazer

```bash
python3 scripts/som/gerar.py FONTES ffmpeg            # todos os bancos
python3 scripts/som/gerar.py FONTES ffmpeg plateia    # só um
node scripts/som/igualar.mjs                          # iguala o volume sentido, com o app aberto
node scripts/som/medir.mjs                            # confere, com o app aberto
```

`FONTES` é uma pasta com `vcsl/`, `vsco/`, `violao/` e `melodica/`. Precisa de Python 3 com numpy e do ffmpeg.

O gerador corta o silêncio, afina cada nota, acha o laço que não estala, iguala o volume e põe um clique de referência no começo. Pelo clique, o app mede o atraso que cada navegador acrescenta ao abrir o MP3.

O `igualar.mjs` mede cada nota como o ouvido sente (LUFS) e guarda o acerto em `trim`. Os três instrumentos chegam a -19,5. **Rode sempre depois do gerador**, que apaga os acertos, e depois de mexer em `SOFTEN`, o filtro que tira a dureza da gaita (`src/audio/synth.ts`).

O `medir.mjs` toca todas as notas para o próprio ouvinte do app. Todas precisam ser reconhecidas, o metrônomo não pode virar nota e nada pode passar de 1 no pico. A banda fica de 5 a 12 dB abaixo da melodia.

## De onde veio cada som

| Banco | Fonte | Licença |
|---|---|---|
| `gaita`, `flauta` | [VCSL](https://github.com/sgossner/VCSL), Versilian Studios | CC0 1.0 |
| `escaleta` | [Melodica soundfont](https://musical-artifacts.com/artifacts/3395), de BAGEL | CC BY 3.0, **crédito obrigatório** |
| `violao` | [Spanish Classical Guitar](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html), FreePats | CC0 1.0 |
| `banda` | VCSL (percussão) e [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) (contrabaixo) | CC0 1.0 |
| `sinais` | VCSL (madeira e vibrafone) | CC0 1.0 |
| `plateia` | VCSL (palmas), dez palmas somadas em uma sala | CC0 1.0 |

O crédito da escaleta também aparece no app, em Ajustes. Não tire.

## Onde cada som toca

- **Melodias, demonstrações, segunda voz:** `src/audio/synth.ts` (`reedNote`), sempre pela mesma sala (`room.ts`).
- **Banda por estilo:** `src/audio/band.ts`.
- **Momentos do app** (acerto, estrela, recorde, medalha, favorita): `src/audio/cues.ts`. Um som novo entra na lista `BELLS`, na mesma escala dos outros.
- **Troca de instrumento:** `src/audio/greeting.ts`.
- Enquanto um sinal toca, o microfone ignora o que ouve (`deafen`), para o app não corrigir a si mesmo.
