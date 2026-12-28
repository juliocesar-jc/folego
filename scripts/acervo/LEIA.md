# Como o acervo é feito

`public/acervo` guarda cerca de 15 mil melodias já adaptadas para os três instrumentos. Nada é copiado de sites de tablatura: tudo parte de partituras livres.

## Fontes

| Fonte | O que entra | Licença |
|---|---|---|
| [PDMX](https://zenodo.org/records/15571083) | Partituras sem conflito de licença, de autores mortos até 1955 ou tradicionais com prova | Domínio público ou CC0 |
| [OpenScore Lieder](https://github.com/OpenScore/Lieder) | A linha da voz | CC0 |
| [Open Hymnal](http://openhymnal.org/) | Hinos | Domínio público |
| [Mutopia Project](https://www.mutopiaproject.org/) | Peças escolhidas uma a uma e livros de danças | Domínio público, CC0 ou CC BY (o crédito aparece na origem da música); CC BY-SA não entra |
| [Wikimedia Commons](https://commons.wikimedia.org/) | MIDIs escolhidos um a um em `procuradas.tsv` | Domínio público ou CC0, conferido arquivo por arquivo |
| [Livros transcritos por John Chambers](http://trillian.mit.edu/~jc/music/book/) | Livros impressos entre 1651 e 1882 | Obras em domínio público |
| *Cantigas das Creanças e do Povo*, de Alexina de Magalhães Pinto, 1911 ([Wikimedia Commons](https://commons.wikimedia.org/)) | 57 cantigas transcritas em `brasileiras.abc` | Domínio público |
| *Canções Populares do Brazil*, de Júlia de Brito Mendes, 1911 ([Internet Archive](https://archive.org/)) | 65 canções e modinhas, idem | Domínio público |
| *Ensaio sobre a Música Brasileira*, de Mário de Andrade (morto em 1945), 1928 (Wikimedia Commons) | 79 cantos populares, idem | Domínio público |
| *Brejeiro*, de Ernesto Nazareth, edição Jos. W. Stern, Nova York, 1914 (Internet Archive) | 1 peça, idem | Domínio público |

O rótulo "domínio público" do PDMX é dado por quem enviou e erra bastante. Por isso quem decide é o autor, conferido no Wikidata, e "tradicional" só vale quando o título aparece em um livro antigo.

Ficam de fora, mesmo com rótulo livre:

- Autor morto depois de 1955 (regra do Brasil) ou, se morto de 1931 em diante, obra publicada depois de 1930 (regra dos Estados Unidos).
- Obra moderna com nome de autor antigo, como o "Adagio de Albinoni" (Giazotto) e a "Ave Maria de Caccini" (Vavilov).
- Fontes que não dão permissão: The Session (proíbe uso com modelos de linguagem), Musica Brasilis (sem licença aberta) e as transcrições do O'Neill em GPL.

## Arquivos escolhidos à mão

- `procuradas.tsv`: músicas famosas, com arquivo, voz, corte, título e autor conferidos. Entram antes de tudo, junto com `brasileiras.abc`.
- `brasileiras.abc`: melodias transcritas de livros brasileiros antigos. `S:` é o livro e a página do PDF e dá o id da música: não mude. `N:` é a origem que aparece no app, e `C:` só existe quando o livro dá o autor. Ao acrescentar uma, confira nota por nota com a página impressa.
- `titulos.json`: conserta título e autor pelo id da música. Um valor vazio recusa a música, inclusive a que já estava no acervo.
- `nomes.json`: título em português e no original, usado também na busca.

Os ids não mudam: favoritas e recordes apontam para eles. O que já estava em `public/acervo` continua lá, a não ser que `titulos.json` recuse.

## Passos

Baixe as fontes para uma pasta fora do projeto, `FONTES`, com esta forma:

```text
abc/wd/compositores.tsv     nome, nascimento, morte e nº de páginas, exportado do Wikidata
abc/juntos/, abc/avulsos/   livros em ABC, uma pasta por livro
abc/hinos/h.abc             Open Hymnal
lieder/vozes.json           saída de lieder.py
pdmx/escolhidas2/           saída de selecionar.py
mutopia/                    saída de mutopia.py
commons/                    saída de commons.py
```

Depois rode:

```bash
python3 -I scripts/acervo/selecionar.py PDMX.csv mid.tar.gz FONTES/abc/wd/compositores.tsv catalogo.tsv FONTES/pdmx/escolhidas2 FONTES/abc/juntos/* FONTES/abc/avulsos/*
python3 -I scripts/acervo/lieder.py pasta-do-openscore FONTES/lieder/vozes.json
python3 -I scripts/acervo/mutopia.py pasta-do-MutopiaProject FONTES/mutopia
python3 -I scripts/acervo/commons.py FONTES/abc/wd/compositores.tsv scripts/acervo/procuradas.tsv FONTES/commons
node scripts/acervo/gerar.ts FONTES [acervo-anterior] [saída]
```

`gerar.ts` confere cada melodia, escolhe a voz principal, transpõe e só aceita o que cabe inteiro na gaita, na flauta e na escaleta. No fim, mostra quantas ficaram de fora e por quê.

Mudou algum arquivo de `public/acervo`? Aumente `VERSION` em `src/library/acervo.ts`, para quem já usa o app receber o novo.

## Tablaturas de outros sites

`links.py` monta `public/tablaturas.tsv` só com o nome da música e o endereço da página, tirados do mapa público de cada site. As notas continuam lá.
