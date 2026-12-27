# Como o acervo é feito

`public/acervo` guarda cerca de 13 mil melodias já adaptadas para os três instrumentos. Nada é copiado de sites de tablatura: tudo parte de partituras livres.

## Fontes

| Fonte | O que entra | Licença |
|---|---|---|
| [PDMX](https://zenodo.org/records/15571083) | Partituras sem conflito de licença, de autores mortos até 1955 ou tradicionais com prova | Domínio público ou CC0 |
| [OpenScore Lieder](https://github.com/OpenScore/Lieder) | A linha da voz | CC0 |
| [Open Hymnal](http://openhymnal.org/) | Hinos | Domínio público |
| [Livros transcritos por John Chambers](http://trillian.mit.edu/~jc/music/book/) | Livros impressos entre 1651 e 1882 | Obras em domínio público |

O rótulo "domínio público" do PDMX é dado por quem enviou e erra bastante. Por isso quem decide é o autor, conferido no Wikidata, e "tradicional" só vale quando o título aparece em um livro antigo.

## Passos

Baixe as fontes para uma pasta fora do projeto, `FONTES`, com esta forma:

```text
abc/wd/compositores.tsv     nome, nascimento, morte e nº de páginas, exportado do Wikidata
abc/juntos/, abc/avulsos/   livros em ABC, uma pasta por livro
abc/hinos/h.abc             Open Hymnal
lieder/vozes.json           saída de lieder.py
pdmx/escolhidas2/           saída de selecionar.py
```

Depois rode:

```bash
python3 -I scripts/acervo/selecionar.py PDMX.csv mid.tar.gz FONTES/abc/wd/compositores.tsv catalogo.tsv FONTES/pdmx/escolhidas2 FONTES/abc/juntos/* FONTES/abc/avulsos/*
python3 -I scripts/acervo/lieder.py pasta-do-openscore FONTES/lieder/vozes.json
node scripts/acervo/gerar.ts FONTES
```

`gerar.ts` confere cada melodia, escolhe a voz principal, transpõe e só aceita o que cabe inteiro na gaita, na flauta e na escaleta. No fim, mostra quantas ficaram de fora e por quê.

Mudou algum arquivo de `public/acervo`? Aumente `VERSION` em `src/library/acervo.ts`, para quem já usa o app receber o novo.

## Tablaturas de outros sites

`links.py` monta `public/tablaturas.tsv` só com o nome da música e o endereço da página, tirados do mapa público de cada site. As notas continuam lá.
