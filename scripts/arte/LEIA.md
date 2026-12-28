# Arte dos instrumentos

Tudo sai de scripts: não há arquivo `.blend`. O mesmo script faz o modelo leve do app e a versão densa das fotos.

| Arquivo | O que faz |
|---|---|
| `blender/comum.py` | Modelagem por campo de distância (cortes e filetes exatos), normais, UV, oclusão, materiais, luz e câmera |
| `blender/gaita.py`, `flauta.py`, `escaleta.py` | Um instrumento cada, com as medidas de `src/three/{harp,recorder,melodica}.ts` |
| `gravura.mjs` | Desenha nome e números com a Archivo, só para as fotos |
| `comprimir.sh` | GLB final: WebP e meshopt (precisa de `MeshoptDecoder` no `GLTFLoader`) |
| `aliviar.mjs` | Depois do anterior: soma a cada malha pesada uma parte leve, no mesmo arquivo, para as sombras e os aparelhos fracos |
| `revelar.mjs` | PNG do Blender → `src/assets/*.webp` |
| `prova.html` | Abre um GLB no three.js: `/scripts/arte/prova.html?m=flauta&rx=0.9&zoom=3&x=-4` com `npm run dev` |

## Como rodar

Blender 5.2 ou mais novo. `ARTE_TMP` guarda os intermediários; `ARTE_HDRI` é a pasta com `studio_small_09.hdr`.

```sh
export ARTE_TMP=/tmp/folego-arte ARTE_HDRI=/pasta/do/hdr
cd scripts/arte && node gravura.mjs
B="blender -b --factory-startup -P"
$B blender/gaita.py -- modo=glb                  # também flauta.py e escaleta.py
$B blender/escaleta.py -- modo=glb teclas=37
./comprimir.sh gaita flauta escaleta escaleta-37
node aliviar.mjs entrada.glb saida.glb            # um arquivo por vez, a mão (src/assets/maos/mao.glb) também; pacotes necessários no topo do script
$B blender/gaita.py -- modo=foto amostras=256 escala=1.05
$B blender/gaita.py -- modo=cena amostras=384
node revelar.mjs gaita cena-gaita                # idem flauta e escaleta
```

Para testar rápido: `escala=0.4 amostras=48 vista=perto`. Sem placa CUDA, use `gpu=0`.

## Objetos, medalhas e ícone

| Arquivo | O que faz |
|---|---|
| `papelaria.mjs` | Impressos: partitura gravada pelo abcjs, tablatura, escala do metrônomo, mostrador do medidor, tabela de digitação, capa e rótulo do disco |
| `medalhas.mjs` | Desenho chapado e contorno das 18 medalhas |
| `blender/objetos/pecas.py` | Oficina: torno, recorte com chanfro, tubo, folha; madeira, latão, laca, couro, papel, vidro; estúdio e enquadramento |
| `blender/objetos/treino.py`, `mais.py` | Um objeto por função |
| `blender/objetos/banda.py` | Pandeiro |
| `blender/objetos/roda.py`, `revelar-roda.mjs` | Pandeiro da tela Improvisar, em camadas: corpo e platinelas. Vai para `src/jam` |
| `blender/objetos/estudo.py` | Amplificador, medidor e prancha de digitação |
| `blender/objetos/palco.py`, `revelar-palco.mjs` | Metrônomo da tela Metrônomo, em três camadas: caixa, haste e peso. Vai para `src/assets/palco` |
| `blender/objetos/fotos.py` | Fotografa os objetos |
| `blender/objetos/medalhas.py` | Desenho vira cloisonné: filete em cada troca de cor, esmalte por dentro, latão maciço em magenta. `-off` é a peça em ardósia |
| `blender/objetos/icone.py` | Ícone do app, três variações; vale a `c` |
| `revelar-objetos.mjs` | Junta peça e sombra e grava os WebP |

```sh
cd scripts/arte && node papelaria.mjs && node medalhas.mjs
$B blender/objetos/fotos.py -- so=metronomo,fones amostras=200     # sem `so`, todos
$B blender/objetos/medalhas.py -- so=som,trio amostras=128         # `refazer=1` depois de mexer no relevo
$B blender/objetos/icone.py -- v=c lado=1024 amostras=300          # recortável: cheio=0.67 sufixo=-m
node revelar-objetos.mjs metronomo fones
node revelar-objetos.mjs medalhas som som-off trio trio-off
```

Cada peça tem duas fotos: ela, sem chão, e só a sombra que ela faz. A sombra entra como preto transparente, então a imagem serve a qualquer parede.
O impresso e o objeto não podem ter o mesmo nome: os dois vão para a mesma pasta temporária, e um apaga o outro.
Para criar um objeto: uma função que monta a peça sobre z = 0, com a frente em -Y, e o nome dela em `OBJETOS`. Luz, lente e enquadramento são da casa; `direcao=direcao(27, 21)` é o três quartos padrão.

## Vitrine

O instrumento na sala escura, girando na mão: `src/components/Showcase.tsx`. Os quadros são pré-renderizados.

| Arquivo | O que faz |
|---|---|
| `blender/vitrine.py` | Sala na cor da parede, facho, luz do instrumento, pose de cada quadro e as duas composições: `larga` e `alta` |
| `blender/vitrine_tom.py` | Tom, bordas na cor exata da parede e fundo igual em todos os quadros |
| `vitrine-revelar.mjs` | Foto principal em `src/assets/vitrine-*.webp`, sequência AVIF em `public/vitrine/v2/*.pack` e as cores em `src/assets/vitrine.json` |
| `vitrine.html`, `vitrine.tsx` | Prova: `/scripts/arte/vitrine.html?i=flauta` com `npm run dev` |

```sh
B2="blender -b --factory-startup -P"
$B2 blender/vitrine.py -- inst=gaita comp=larga escala=1.5 amostras=112      # 33 quadros; montar=1 depois de mexer no modelo
$B2 blender/vitrine_tom.py -- inst=gaita comp=larga
node vitrine-revelar.mjs gaita larga 66                                       # o número é a qualidade do AVIF
```

Para uma prova rápida: `quadros=vazio,0,16,32 escala=0.5 amostras=32 sufixo=-t`, e `medir=1` no segundo passo grava PNG.
O quadro 16 é a pose principal, a mesma da foto: o canvas entra por cima dela sem salto. Por isso foto e pacote saem sempre do mesmo render.
O aparelho guarda os pacotes sem prazo. Ao refazer a arte, troque `v2` por `v3` em `vitrine-revelar.mjs` e em `Showcase.tsx`, e apague a pasta antiga.
A cor da parede está em `PAREDE` (vitrine.py e vitrine_tom.py) e em `WALL` (vitrine-revelar.mjs): as três têm de ser iguais.

## Licenças

- Modelos, texturas e fotos: feitos aqui, sem marca nem desenho de terceiros. As melodias impressas nos objetos foram inventadas aqui.
- `studio_small_09.hdr`: Poly Haven, CC0 (https://polyhaven.com/a/studio_small_09). Só ilumina as fotos; não vai para o app.
- Archivo: SIL OFL 1.1. Ferramentas: Blender (GPL, não afeta o resultado), glTF-Transform, meshoptimizer e abcjs (MIT).
- Medidas: tabela de furos publicada pela Dolmetsch e dimensões de catálogo de gaitas de 10 furos e escaletas de 32 teclas.
