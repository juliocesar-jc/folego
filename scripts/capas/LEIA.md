# Capas: arte de museu

As capas do app são obras em domínio público ou CC0, conferidas na ficha do próprio acervo. Nenhum artista morto depois de 1955.

| Arquivo | O que faz |
| --- | --- |
| `obras.txt` | A curadoria, uma obra por linha: chave, id, título, estilos, assuntos, recorte, e ano, artista e museu quando a ficha não serve |
| `retratos.txt` | Retratos dos autores: chave, id, nome curto usado na tela, recorte, crédito |
| `nomes.json` | Troca o nome do artista como vem na ficha pelo que aparece no app |
| `fontes.mjs` | Lê as fichas; devolve `null` para o que não for CC0 ou domínio público declarado |
| `garimpo.mjs` | Busca e monta folhas de contato para escolher no olho |
| `gerar.mjs` | Recorta, grava `public/arte/**` e escreve `src/content/art.ts` |
| `folha.mjs` | Folha de contato do que está no app, com as cores |

## Refazer

```sh
export CAPAS_TMP=/uma/pasta/temporaria   # fichas e imagens baixadas ficam aqui
node scripts/capas/gerar.mjs             # só o que mudou
node scripts/capas/gerar.mjs tudo        # comprime tudo outra vez
node scripts/capas/folha.mjs folha.png 10 150
npx vitest run tests/artwork.test.ts
```

O `sharp` já vem com as dependências do projeto. Só o garimpo na National Gallery of Art pede as tabelas abertas dela (`objects.csv`, `objects_constituents.csv`, `constituents.csv`, `published_images.csv`, em github.com/NationalGalleryOfArt/opendata) dentro de `$CAPAS_TMP/nga`.

Com `CAPAS_SEM_REDE=1` o `gerar.mjs` usa só o que já foi baixado.

## Chaves

`met-` Metropolitan Museum of Art, `cma-` Cleveland Museum of Art, `nga-` National Gallery of Art, `wmc-` página do Wikimedia Commons (o museu dono vai escrito na linha).

Letras dos estilos: `i` infantil, `b` brasileira, `f` folk, `c` clássica, `e` celta, `u` blues, `n` Natal, `h` hinos, `d` danças, `p` própria, `m` moderna (famosas sem notas).

Recorte: `x,y,lado`, com o centro em fração da imagem e o lado em fração do menor lado; ou `*.95`, que tira 5% de borda e deixa o `sharp` achar o assunto. Depois disso o `gerar.mjs` aperta sozinho as bordas onde sobrou papel ou moldura (`bordas.mjs`); um `!` no fim do recorte desliga esse aperto. `node scripts/capas/bordas.mjs` lista o que ainda parece ter sobra.

## Cores

`ground` parte do matiz mais marcante da obra e anda até o tom de parede mais próximo: vinho, terracota queimada, verde garrafa, petróleo, azul noite ou ameixa. Contraste com branco sempre acima de 7. `spot` é um segundo matiz da obra, claro.

## Trocar a capa de uma música

Ponha o id da música e o da obra em `HAND`, em `src/library/artwork.ts`. O teste avisa se duas músicas do app, ou as quatro primeiras de um roteiro, ficarem com a mesma capa.

## Educação com os museus

Um pedido por vez em cada servidor, com pausa, respeitando o `retry-after`. O Commons corta depressa quem corre. O Art Institute of Chicago bloqueia automação e ficou de fora.

## Fontes e licenças

337 obras. Cada linha de `src/content/art.ts` leva o endereço da ficha, e o `fontes.mjs` só aceita o que a própria ficha declara livre.

| Fonte | Obras | Condição exigida | Endereço |
| --- | --- | --- | --- |
| National Gallery of Art, Washington | 155 | `openaccess` = 1 (CC0) | https://www.nga.gov/open-access-images.html |
| The Metropolitan Museum of Art | 59 | `isPublicDomain` verdadeiro (CC0) | https://www.metmuseum.org/about-the-met/policies-and-documents/open-access |
| Cleveland Museum of Art | 57 | `share_license_status` = CC0 | https://www.clevelandart.org/open-access |
| Wikimedia Commons | 66 | licença escrita como domínio público | https://commons.wikimedia.org |

As 66 do Commons são de acervos sem API aberta: Marianne North Gallery (Kew), Museu Nacional de Belas Artes, Museu Afro Brasil, Pinacoteca de São Paulo, Musée d'Orsay, MoMA, Kröller-Müller e outros. Nesses casos quem declara o domínio público é a página do Commons, não o museu. Onde o dono não é claro, o app mostra "Wikimedia Commons".

Os 31 retratos de `retratos.txt` também vêm do Commons, em domínio público. A foto de Chiquinha Gonzaga chegou colorida por alguém, e a cor foi retirada. O retrato de Vivaldi é o anônimo de Bolonha, tido por tradição como o dele.
