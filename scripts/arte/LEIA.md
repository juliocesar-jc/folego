# Arte dos instrumentos

Tudo sai de scripts: não há arquivo `.blend`. O mesmo script faz o modelo leve do app e a versão densa das fotos.

| Arquivo | O que faz |
|---|---|
| `blender/comum.py` | Modelagem por campo de distância (cortes e filetes exatos), normais, UV, oclusão, materiais, luz e câmera |
| `blender/gaita.py`, `flauta.py`, `escaleta.py` | Um instrumento cada, com as medidas de `src/three/{harp,recorder,melodica}.ts` |
| `gravura.mjs` | Desenha nome e números com a Archivo, só para as fotos |
| `comprimir.sh` | GLB final: WebP e meshopt (precisa de `MeshoptDecoder` no `GLTFLoader`) |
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
$B blender/gaita.py -- modo=foto amostras=256 escala=1.05
$B blender/gaita.py -- modo=cena amostras=384
node revelar.mjs gaita cena-gaita                # idem flauta e escaleta
```

Para testar rápido: `escala=0.4 amostras=48 vista=perto`. Sem placa CUDA, use `gpu=0`.

## Licenças

- Modelos, texturas e fotos: feitos aqui, sem marca nem desenho de terceiros.
- `studio_small_09.hdr`: Poly Haven, CC0 (https://polyhaven.com/a/studio_small_09). Só ilumina as fotos; não vai para o app.
- Archivo: SIL OFL 1.1. Ferramentas: Blender (GPL, não afeta o resultado), glTF-Transform e meshoptimizer (MIT).
- Medidas: tabela de furos publicada pela Dolmetsch e dimensões de catálogo de gaitas de 10 furos e escaletas de 32 teclas.
