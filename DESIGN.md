# Direção visual do Fôlego

**Caráter:** uma galeria à noite, depois que todo mundo foi embora. Paredes escuras com cor, quadros iluminados, instrumentos em exposição. Você tem a chave e pode tocar em tudo.

**O gesto único:** cada instrumento tem a sua sala. Trocar de instrumento troca a parede do app inteiro. Uma música também tem sala: com ela aberta, a cor da obra que é a capa pinta a parede do app inteiro, do guia em 3D ao treino.

## As salas

| Sala | Parede | Destaque |
|---|---|---|
| Gaita | Vinho `#35111d` | Damasco `#ffc891` |
| Flauta doce | Petróleo `#0c3334` | Cidra `#ebe48c` |
| Escaleta | Azul-noite `#17214a` | Rosa `#ffb5bf` |

A parede cobre quase tudo; o destaque aparece no botão principal, no que está escolhido e no que é o próximo passo. Um destaque por tela já basta. Não existe tema claro.

## Peças

| Peça | Regra |
|---|---|
| Capa | Quadrada, com uma obra de museu em domínio público escolhida para a música. A ficha da obra fica na página da música. |
| Sala da música | `ground`, tirada da obra: escura, com cor, contraste mínimo de 7:1 com branco. Nela, o botão principal é branco. |
| Vitrine | O instrumento em 3D sob um foco de luz, em Hoje, na primeira vez e nas telas vazias. Cada outra tela abre com a própria peça: a Trilha com o objeto ou a capa da lição, Progresso com as medalhas, a música com a capa e o disco. Gira com o arrasto. O fundo termina exatamente na cor da parede. |
| Prateleira | O treino do dia são objetos de pé em uma prateleira, na ordem em que você vai usar. |
| Objeto | Cada tipo de bloco, treino e forma de trazer música tem um objeto em 3D. O mesmo em todas as telas. |
| Semana | Os sete dias são furos de gaita, furos de flauta ou teclas de escaleta, que acendem com o treino. |
| Anel | A melhor nota de 0 a 100. O mesmo nos modos da música e nas técnicas. |
| Mapa da música | Cada compasso é uma coluna que enche com a precisão, na cor do Anel. As notas passam por cima, em branco. Nunca laranja nem azul. |
| Escada | A subida de andamento: seis degraus, só o de agora aceso. |
| Antes e depois | Duas ondas na mesma linha do tempo. A que toca fica clara. |
| Ferramenta | Afinador e metrônomo são palco: o ponteiro ou o pêndulo ocupa a tela, e a nota se lê a dois metros. |
| Cartaz do tema | A obra emoldurada na parede, com o caminho das lições abaixo. |
| Pauta | Desenhada em claro sobre a parede, sem papel branco. |
| Pandeiro | A roda de compassos em Improvisar: uma platinela por compasso, e só a de agora acende. É também o botão de tocar. |
| Papel de medida | No laboratório, o som vira um traço que corre como em um registrador. A faixa verde é o alvo; verde só quando está nela. |
| Prancha | Todas as notas do instrumento lado a lado, como em um atlas. Só a escolhida tem cor cheia. |
| Folha impressa | Tinta escura no branco, uma página A4, sem cor de sala. Laranja e azul continuam valendo. |
| Diário | Três palavras e uma linha. Sem nota, sem rosto e sem cobrança. |
| Recital | O único momento em que o app apaga a luz: um foco, o instrumento e nada que aponte erro. |
| Painel | Um tom acima da parede, canto `--r-panel`, sem borda nem sombra. O título diz como está agora. |
| Medalha | Esmalte e metal quando ganha. Quando falta, dá para ver qual é e quanto falta. |
| Palco | O tom mais fundo da parede, nas telas de tocar: lido de longe, sem brilho. |
| Soprar, aspirar, nota | Laranja, azul e amarelo. Só na tablatura e no instrumento, nunca como enfeite. |
| Letra | Mona Sans: larga nos títulos e números, normal no texto. |
| Marca | O "ô": a boca do instrumento é a letra, e o ar que sai é o acento. |
| Sombra | Só embaixo do que é objeto: capa, disco, medalha, instrumento. |

As cores são variáveis no topo de `src/styles.css`. Nenhuma tela escreve cor de parede ou destaque à mão.

## Movimento

| Movimento | Quando |
|---|---|
| Trocar de aba | Corte seco, no mesmo quadro. Só o traço embaixo do nome desliza. A página nunca some, clareia ou se mistura com a outra. |
| Trocar de instrumento | A sala nova se abre em círculo a partir do nome tocado. |
| Caixa de discos | As capas giram com a rolagem, e a sala muda para a cor da capa da frente. |
| Capa que voa | A capa tocada na lista vira a capa da página. A volta desfaz o caminho. |
| Disco | Sai da capa quando há música nele e gira enquanto ela toca. |
| Vitrine | Gira um pouco ao aparecer e depois só pela mão da pessoa. |
| Caminho da trilha | A linha se pinta até a lição de agora. |
| Placar, papel picado, medalha | Só em conquista: 85 ou mais, recorde, treino feito, medalha nova. |

Com "reduzir movimento" ligado no aparelho, nada disso acontece e nada se perde.

## Som

- O instrumento soa como instrumento: gravação real, com licença livre. Nada de som de videogame.
- Aviso é curto e raro: acerto, estrela, recorde, medalha e favorita. Trocar de instrumento toca uma frase curta dele.
- Erro não tem som de erro. O pior aviso é uma nota neutra.
- Nenhum aviso toca enquanto a pessoa toca, porque o microfone ouviria.
- Tudo passa pela mesma sala, com o mesmo eco discreto.

## O que não entra

- Ilustração geométrica genérica, ícone de linha em círculo colorido, figura que serviria para qualquer app.
- Preto puro com neon, degradê de enfeite, vidro fosco em cartão, brilho em texto.
- Rótulos em maiúsculas espaçadas, setas de enfeite, pontos separando dados.
- Texto que explica o óbvio. Cada frase diz o que aconteceu ou o que fazer.
- Obra sem licença aberta confirmada, com nudez, violência ou recorte que mostre moldura e margem.
