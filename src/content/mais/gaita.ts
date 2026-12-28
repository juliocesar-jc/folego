import { SOURCE } from './fontes.ts'
import { drills, lessons } from './make.ts'

const HOLD = { name: 'Wikibooks, como segurar', url: 'https://en.wikibooks.org/wiki/Harmonica/Basic_Holding_and_Playing_a_Harmonica' }
const THOMANN = { name: 'Thomann, como tocar gaita', url: 'https://www.thomann.co.uk/onlineexpert_page_harmonicas_how_to_play.html' }
const SINGLE = { name: 'Harmonica.com, notas isoladas', url: 'https://www.harmonica.com/single-notes/' }
const BENDING = { name: 'Wikibooks, bends', url: 'https://en.wikibooks.org/wiki/Harmonica/Bending' }
const POSITIONS = { name: 'Wikibooks, posições', url: 'https://en.wikibooks.org/wiki/Harmonica/Positions' }
const TRAIN = { name: 'Learn the Harmonica, ritmo de trem', url: 'https://www.learntheharmonica.com/post/train-rhythms-chugging-harmonica-lesson-tabs' }
const DUMMIES = 'https://www.dummies.com/article/'
const BLUES = { name: 'Dummies, blues de 12 compassos', url: DUMMIES + 'play-the-12-bar-blues-on-the-harmonica-with-second-position-146616' }
const TONGUE = { name: 'Dummies, bloqueio de língua', url: DUMMIES + 'how-to-form-a-tongue-block-embouchure-on-the-harmonica-146639' }
const SPLITS = { name: 'Dummies, intervalos com a língua', url: DUMMIES + 'how-to-play-variable-splits-on-the-harmonica-146604' }
const OVER = { name: 'Dummies, primeiros overblows', url: DUMMIES + 'how-to-play-your-first-overblows-on-the-harmonica-146600' }

export const MORE_HARP_DRILLS = drills([
  ['g-tres-notas', 'alternar', 'Três notas vizinhas', 'Dó, Ré e Mi: sopra, aspira, sopra ao lado.', '4 -4 5 -4 4 5 -4 4 -4 5 4'],
  ['g-cinco-notas', 'alternar', 'Cinco notas, ida e volta', 'Diga o número antes de tocar.', '4 -4 5 -5 6 -5 5 -4 4 5 6 5 4'],
  ['g-frase-ar', 'respirar', 'Uma frase, um ar', 'Quatro notas no mesmo sopro, sem cortar.', '4*700 5*700 6*700 5*1200 -4*700 -5*700 -6*700 -5*1200'],
  ['g-setimo', 'escala', 'A virada do furo 7', 'No 7, a nota de baixo é aspirada e a de cima é soprada.', '6 -6 -7 7 -7 -6 6 -7 7 -7 -6 6'],
  ['g-ligado', 'vizinhos', 'Ligar sem cortar', 'Só a primeira nota tem ataque. A gaita desliza no mesmo ar.', '4*600 5*600 6*600 5*600 4*900 -4*600 -5*600 -6*600 -5*600 -4*900'],
  ['g-curtas', 'articulacao', 'Notas curtas', 'Diga "tut" sem voz: a língua começa e termina a nota.', '4 5 6 5 4 -4 -5 -6 -5 -4 4 4 5 5 6'],
  ['g-tercas', 'saltos', 'Escala em terças', 'Uma nota sim, uma não. Pense no par antes de andar.', '4 5 -4 -5 5 6 -5 -6 6 -7 -6 7'],
  ['g-arpejos', 'saltos', 'Os três acordes, nota por nota', 'Dó, Fá e Sol, os acordes de quase toda canção simples.', '4 5 6 5 4 -5 -6 7 -6 -5 6 -7 -8 -7 6'],
  ['g-uma-oitava-acima', 'agudos', 'A mesma frase no agudo', 'Compare com a frase no 4. O agudo pede menos ar.', '4 5 -5 6 7 8 -9 9'],
  ['g-trem-dois', 'acordes', 'O trem com apito', 'Quatro acordes e o apito: dois furos juntos, sustentados.', '-1+-2+-3 -1+-2+-3 1+2+3 1+2+3 -1+-2+-3 -1+-2+-3 1+2+3 1+2+3 -4+-5*1200'],
  ['g-pergunta', 'blues', 'Pergunta e resposta', 'A pergunta sobe e fica no ar. A resposta desce e descansa no 2.', "-2 -2 -3' 4 -4 -4 -5 -4 4 -3' -2"],
  ['g-volta', 'blues', 'O fim do blues', 'Uma descida que avisa: a volta vai recomeçar.', "6 -5 -4 -4' 4 -3' -2 -1"],
  ['g-santos-dois', 'segunda', 'Uma melodia em outra casa', 'A mesma frase dos Saints, agora começando no 2 aspirado.', '-2 -3 4 -4 -2 -3 4 -4 -2 -3 4 -4 -3 -2 -3'],
  ['g-setima', 'segunda', 'A nota que dá cor', 'O 5 aspirado é a sétima menor. É ela que deixa a escala com cara de blues.', '-2 -3 -4 -5 -4 -5 6 -5 -4 -3 -2'],
  ['g-bend-melodia', 'bends', 'Bend no meio da frase', 'O bend entra de passagem, sem parar o ar.', "-4 -4' 4 -4 -4' 4 -3 -2 -3 4 -4' -4"],
  ['g-penta-maior', 'bends-fundos', 'Pentatônica maior completa', 'O 3 desce um tom inteiro para virar Lá.', "-2 -3'' -3 -4 5 6 5 -4 -3 -3'' -2"],
  ['g-bend-2-frase', 'bends-fundos', 'Cair no 2', 'Chegue no 2 por baixo: nasce dobrado e sobe.', "-2'' -2 -2'' -2 -3' -2 -2'' -2 -1"],
  ['g-tremula', 'garganta', 'Trêmulo entre dois furos', 'Balance a gaita entre o 4 e o 5, sempre puxando.', '-4 -5 -4 -5 -4 -5 -4 -5 -4*1500'],
  ['g-lingua-acorde', 'lingua', 'Nota e acorde', 'Tape para a melodia, solte para o acorde.', '4 1+2+3 4 1+2+3 5 2+3+4 6 4+5+6 4'],
  ['g-oitavas-ar', 'oitavas', 'Oitavas em sequência', 'A distância entre os cantos da boca não muda.', '4*900 5*900 6*900 7*900 6*900 5*900 4*1300'],
  ['g-agudo-blues', 'bends-soprados', 'Blues no alto da gaita', 'Primeira posição, com o 8 e o 9 dobrados.', "7 8' 8 9 9' 9 8 8' 7"],
  ['g-quinta', 'improviso', 'Quinta posição', 'Mi menor sem nenhum bend: comece e termine no 2 soprado.', '2 -2 -3 -4 5 -4 -3 -2 2'],
  ['g-overblow-escala', 'overblow', 'Overblow dentro da frase', 'O 6 overblow liga o Lá ao Si.', '6*500 -6*500 6o*500 -7*500 7*700'],
  ['g-tapa-nota', 'lingua', 'Acorde que vira nota', 'Comece com três furos e feche dois com a língua.', '2+3+4 4 2+3+4 4 3+4+5 5 4+5+6 6 3+4+5 5 2+3+4 4'],
  ['g-solta-acorde', 'lingua', 'Nota que vira acorde', 'Segure a nota, tape tudo e solte o acorde de uma vez.', '-4 -1+-2+-3 -4 -1+-2+-3 -5 -2+-3+-4 -4 -1+-2+-3'],
])

export const MORE_HARP = lessons('gaita', [
  [0, 'g-cuidar', 'Cuidar da gaita', 'Deixar o instrumento pronto para durar', [
    ['Boca limpa antes', 'Enxágue a boca antes de tocar. Resto de comida e açúcar grudam nas palhetas e travam o som.'],
    ['Bata depois', 'Ao terminar, vire os furos para baixo e bata a gaita de leve na palma da mão para sair a umidade. Não lave em água corrente.'],
  ], 'read', SOURCE.harpCare, 'como limpar e cuidar da gaita diatônica', ['A gaita secou antes de voltar para o estojo']],
  [0, 'g-pulso', 'Achar o pulso', 'Sentir a batida antes de tocar', [
    ['O pé marca', 'Toda música tem uma batida regular. Bata o pé com ela, sem acelerar nas partes fáceis.'],
    ['Bata a melodia', 'Agora bata na tela uma vez por nota. As longas ocupam mais de uma batida do pé.'],
  ], 'tap:mary', SOURCE.beat, 'como sentir o pulso da música iniciante'],
  [1, 'g-tres-primeiras', 'Três notas vizinhas', 'Tocar Dó, Ré e Mi sem pensar', [
    ['Dó, Ré, Mi', 'Sopre o 4, puxe o 4, sopre o 5. São só três notas, e muitas cantigas vivem nelas.', '4 -4 5'],
    ['A boca chega antes', 'Ande para o próximo furo no fim da nota, não depois que ela acabou.', '5 -4 4'],
  ], 'drill:g-tres-notas', SINGLE, 'gaita iniciante três notas exercício'],
  [1, 'g-primeira-musica', 'A primeira música inteira', 'Ir do começo ao fim sem parar', [
    ['Quase só três notas', 'Mary Had a Little Lamb usa o 4, o −4 e o 5, com uma visita ao 6. Veja a melodia começar.', '5 -4 4 -4 5 5 5'],
    ['Errou, siga', 'Se escapar uma nota, continue. Chegar ao fim ensina mais do que recomeçar.'],
  ], 'song:mary', SINGLE, 'mary had a little lamb gaita tablatura iniciante'],
  [1, 'g-cinco', 'Cinco notas', 'Ir do 4 ao 6 e voltar', [
    ['A sequência', 'Sopra, puxa, sopra, puxa, sopra: 4, −4, 5, −5, 6.', '4 -4 5 -5 6'],
    ['Volte igual', 'Descendo, a ordem do ar também se inverte. Vá devagar na primeira vez.', '6 -5 5 -4 4'],
  ], 'drill:g-cinco-notas', SINGLE, 'gaita exercício furos 4 5 6'],
  [1, 'g-frases', 'Respirar com a frase', 'Usar um ar só para quatro notas', [
    ['Não pare o ar', 'Entre notas do mesmo sentido, o sopro continua. Só a gaita anda.', '4 5 6 5'],
    ['Sobrou ar?', 'Se o pulmão encheu demais ao puxar, solte um pouco pelo nariz entre as frases.'],
  ], 'drill:g-frase-ar', HOLD, 'gaita respiração frases iniciante', ['O ar não para entre as notas']],
  [1, 'g-saints', 'When the Saints', 'Tocar um clássico da gaita', [
    ['A frase que abre', 'Quatro notas que sobem e ficam: 4, 5, −5, 6. Ela aparece três vezes.', '4 5 -5 6'],
    ['Conte a pausa', 'Cada frase começa depois da batida um. Bata o pé e entre no dois.'],
  ], 'song:saints', THOMANN, 'when the saints go marching in gaita iniciante'],
  [1, 'g-virada', 'A virada do furo 7', 'Subir a escala sem tropeçar no fim', [
    ['A ordem troca', 'Até o 6, a nota soprada é a mais grave do furo. Do 7 em diante, a aspirada é que fica embaixo.', '6 -6 -7 7'],
    ['Dois puxados seguidos', 'O −6 e o −7 vêm no mesmo ar. Ande sem parar de puxar.', '-6 -7'],
  ], 'drill:g-setimo', SINGLE, 'gaita escala de dó furo 7 iniciante'],
  [1, 'g-brilha', 'Brilha, Brilha, Estrelinha', 'Saltar do 4 ao 6 no meio da música', [
    ['O primeiro salto', 'A música começa no 4 e pula para o 6. Os dois são soprados: só a gaita anda.', '4 4 6 6'],
    ['A descida é a escala', 'Depois do ponto alto, você desce as cinco notas que já conhece.', '-5 -5 5 5 -4 -4 4'],
  ], 'song:brilha', SINGLE, 'brilha brilha estrelinha gaita tablatura'],
  [1, 'g-jingle', 'Jingle Bells', 'Repetir a mesma nota com clareza', [
    ['Três vezes o 5', 'Diga "tu" sem voz em cada uma, para ouvir três notas e não uma longa.', '5 5 5'],
    ['O refrão inteiro', 'São frases curtas com descanso no fim. Use o descanso para respirar.', '5 6 4 -4 5'],
  ], 'song:jingle', THOMANN, 'jingle bells gaita diatônica iniciante'],
  [2, 'g-ligar', 'Ligar as notas', 'Fazer a melodia cantar', [
    ['Um ataque só', 'No ligado, a língua toca apenas a primeira nota. As outras nascem do mesmo ar.', '4 5 6 5 4'],
    ['Quando usar', 'Melodias lentas pedem ligado. Compare a mesma frase com e sem ataque em cada nota.'],
  ], 'drill:g-ligado', SOURCE.harpTongue, 'gaita legato exercício'],
  [2, 'g-destacar', 'Notas curtas', 'Dar balanço a uma frase', [
    ['A língua fecha a nota', 'Diga "tut" sem voz. O segundo T corta o ar e deixa um espaço antes da próxima.', '4 5 6'],
    ['Curta não é forte', 'Use o mesmo ar de sempre. O que muda é a duração.'],
  ], 'drill:g-curtas', SOURCE.harpTongue, 'gaita staccato articulação língua'],
  [2, 'g-ode', 'Ode à Alegria', 'Tocar uma melodia por graus vizinhos', [
    ['Anda de um em um', 'Quase toda nota é vizinha da anterior. É a escala em forma de música.', '5 5 -5 6 6 -5 5 -4'],
    ['O ponto', 'No fim da frase, a primeira nota dura um tempo e meio, e a seguinte só meio.', '5 -4 -4'],
  ], 'song:ode', SINGLE, 'ode à alegria gaita tablatura'],
  [2, 'g-tercas-li', 'A escala em terças', 'Treinar saltos que toda música usa', [
    ['Um sim, um não', 'Suba dois degraus, volte um. O ouvido logo reconhece o desenho.', '4 5 -4 -5 5 6'],
    ['Pense em pares', 'Cada par tem o mesmo sentido do ar até o 6. No 7, preste atenção.'],
  ], 'drill:g-tercas', SINGLE, 'gaita escala em terças exercício'],
  [2, 'g-susanna', 'Oh! Susanna', 'Manter um andamento alegre', [
    ['A entrada rápida', 'Duas notas curtas levam ao primeiro tempo. Comece antes da batida forte.', '4 -4 5 6 6'],
    ['Até o −6', 'O ponto mais alto da frase é o −6. Chegue nele sem apertar os lábios.', '6 -6 6 5'],
  ], 'song:susanna', THOMANN, 'oh susanna gaita iniciante'],
  [2, 'g-acordes-notas', 'Três acordes, nota por nota', 'Reconhecer Dó, Fá e Sol', [
    ['Dó', 'Todos os furos soprados formam o acorde de Dó.', '4 5 6 7'],
    ['Fá e Sol', 'O Fá usa −5, −6 e 7. O Sol usa 6, −7 e −8.', '-5 -6 7 6 -7 -8'],
  ], 'drill:g-arpejos', POSITIONS, 'gaita arpejos dó fá sol'],
  [2, 'g-ciranda', 'Ciranda, Cirandinha', 'Tocar uma cantiga de roda', [
    ['Cante antes', 'Você já sabe esta de cor. Cante uma vez e depois procure as mesmas notas na gaita.'],
    ['O passo da roda', 'Marque a batida com o pé, como quem gira. Ela não corre nem espera.'],
  ], 'song:ciranda', THOMANN, 'ciranda cirandinha gaita tablatura'],
  [2, 'g-tres-por-quatro', 'O compasso de três', 'Sentir a valsa', [
    ['Um, dois, três', 'A batida forte vem de três em três. Bata o pé no um e a mão no dois e no três.'],
    ['Amazing Grace começa antes', 'A primeira nota entra no três, e a palavra importante cai no um.'],
  ], 'tap:amazing', SOURCE.waltz, 'compasso ternário valsa como contar'],
  [2, 'g-amazing', 'Amazing Grace', 'Cantar com notas longas', [
    ['Do 6 para cima', 'A melodia sobe do 6 soprado até o 9. Pouco ar, boca solta.', '6 7 8 7 8 -8'],
    ['Deixe soar', 'As notas longas são o coração desta música. Abra a mão no meio delas.'],
  ], 'song:amazing', THOMANN, 'amazing grace gaita diatônica'],
  [2, 'g-largo', 'Largo do Novo Mundo', 'Dar tempo a uma melodia lenta', [
    ['Lento é difícil', 'Sem pressa para esconder, cada nota precisa ser bonita. Comece suave e deixe crescer.', '5 6 6 5 -4 4'],
    ['Respire nas vírgulas', 'A frase dura dois compassos. Troque de ar só no fim dela.'],
  ], 'song:largo', THOMANN, 'largo novo mundo dvorak gaita'],
  [2, 'g-trem-apito', 'O trem com apito', 'Juntar ritmo de acordes e nota longa', [
    ['A máquina', 'Dois acordes puxando, dois soprando. Comece devagar e acelere sem perder a igualdade.', '-1+-2+-3 1+2+3'],
    ['O apito', 'Puxe o 4 e o 5 juntos e abra as mãos.', '-4+-5'],
  ], 'drill:g-trem-dois', TRAIN, 'gaita trem apito iniciante'],
  [3, 'g-setima-li', 'A sétima menor', 'Ouvir o que faz soar como blues', [
    ['O 5 aspirado', 'Na segunda posição, o −5 é a sétima menor de Sol. Ele pede para voltar ao 2 ou subir ao 6.', '-2 -3 -4 -5'],
    ['Apoie nela', 'Demore no −5 e resolva no 6. Essa tensão é meio blues andado.', '-5 6'],
  ], 'drill:g-setima', POSITIONS, 'gaita segunda posição sétima blues'],
  [3, 'g-saints-segunda', 'Os Saints em outra casa', 'Tocar uma melodia conhecida na segunda posição', [
    ['Mesmo desenho', 'Em vez de 4, 5, −5, 6, a frase vira −2, −3, 4, −4.', '-2 -3 4 -4'],
    ['Outro sabor', 'A melodia é igual, mas agora o descanso é puxado, com mais peso.'],
  ], 'drill:g-santos-dois', POSITIONS, 'when the saints gaita segunda posição'],
  [3, 'g-pergunta-li', 'Pergunta e resposta', 'Montar uma frase de blues', [
    ['A pergunta sobe', 'Termine em uma nota que não descansa, como o −4.', "-2 -2 -3' 4 -4"],
    ['A resposta desce', 'Use quase as mesmas notas e termine no −2.', "-4 -5 -4 4 -3' -2"],
  ], 'drill:g-pergunta', BLUES, 'gaita blues pergunta e resposta frases'],
  [3, 'g-bend-passagem', 'Bend de passagem', 'Usar o bend dentro da melodia', [
    ['Sem parar o ar', 'O −4 desce meio tom e segue para o 4. É um escorregão, não uma parada.', "-4 -4' 4"],
    ['Chegando de volta', 'No caminho contrário, comece dobrado e solte.', "-4' -4"],
  ], 'drill:g-bend-melodia', BENDING, 'gaita bend furo 4 frase blues'],
  [3, 'g-volta-li', 'O fim do blues', 'Avisar que a volta recomeça', [
    ['O turnaround', 'Nos dois últimos compassos, uma descida curta leva ao acorde de Ré.', "6 -5 -4 -4' 4"],
    ['O 1 aspirado', 'O −1 é Ré: terminar nele deixa a porta aberta para recomeçar.', "-3' -2 -1"],
  ], 'drill:g-volta', BLUES, 'gaita blues turnaround iniciante'],
  [3, 'g-doze-de-novo', 'Doze compassos sem olhar', 'Saber de ouvido onde você está', [
    ['Quatro, dois, dois, quatro', 'Quatro compassos em Sol, dois em Dó, dois em Sol e os quatro finais: Ré, Dó, Sol, Ré.'],
    ['Poucas notas', 'Toque uma frase, espere um compasso e responda. O silêncio também conta.', "-2 -3' 4 -4"],
  ], 'jam:blues12', BLUES, 'blues 12 compassos sol backing track gaita'],
  [4, 'g-penta-li', 'Pentatônica maior', 'Completar cinco notas com o bend de tom inteiro', [
    ['O Lá escondido', "O 3 desce um tom inteiro até o Lá. Compare com o −6, uma oitava acima.", "-3 -3'' -6"],
    ['Com ela, country e folk', 'Sol, Lá, Si, Ré e Mi servem para melodias alegres na segunda posição.', "-2 -3'' -3 -4 5"],
  ], 'drill:g-penta-maior', BENDING, 'gaita pentatônica maior segunda posição'],
  [4, 'g-cair-no-dois', 'Chegar por baixo', 'Atacar o 2 já dobrado', [
    ['Prepare a boca', 'Forme o bend antes de puxar. A nota nasce em Fá e sobe para Sol.', "-2'' -2"],
    ['Um gesto de blues', 'Use no começo da frase. Se usar em todas, perde a graça.'],
  ], 'drill:g-bend-2-frase', BENDING, 'gaita bend furo 2 ataque blues'],
  [4, 'g-tremulo', 'Trêmulo entre dois furos', 'Fazer duas notas ondularem', [
    ['Mexa a gaita', 'Balance rápido entre o −4 e o −5. O movimento vem da mão, e o ar não para.', '-4 -5 -4 -5'],
    ['Devagar primeiro', 'Acelere só quando as duas soarem com o mesmo volume.'],
  ], 'drill:g-tremula', THOMANN, 'gaita shake trêmulo furos 4 e 5'],
  [4, 'g-melodia-acorde', 'Melodia e acorde', 'Acompanhar a si mesmo com a língua', [
    ['Tape e solte', 'Com a língua nos furos da esquerda, só a melodia soa. Ao soltar, entra o acorde.', '4 1+2+3 4'],
    ['No contratempo', 'A melodia fica na batida e o acorde entre elas.'],
  ], 'drill:g-lingua-acorde', TONGUE, 'gaita tongue block vamping acorde melodia'],
  [4, 'g-oitavas-frase', 'Melodia em oitavas', 'Engrossar uma frase inteira', [
    ['O encaixe fica fixo', 'Boca em quatro furos, língua nos dois do meio. A gaita anda, o encaixe não muda.', '1+4 2+5 3+6'],
    ['Escute as duas', 'Se uma ponta some, a boca saiu do lugar. Volte à nota anterior.'],
  ], 'drill:g-oitavas-ar', SPLITS, 'gaita oitavas língua exercício'],
  [4, 'g-scarborough', 'Scarborough Fair', 'Sustentar uma melodia antiga', [
    ['Um clima diferente', 'A melodia não descansa em Dó. Escute onde a frase pousa antes de tocar.'],
    ['Vibrato no fim', 'Use a mão ou a garganta nas notas longas, com ondas lentas.'],
  ], 'song:scarborough', POSITIONS, 'scarborough fair gaita diatônica'],
  [5, 'g-blues-alto', 'Blues no alto da gaita', 'Tocar frases com bends soprados', [
    ['A mesma casa, outro andar', 'Na primeira posição, o topo da gaita dá frases de blues com o 8 e o 9 dobrados.', "7 8' 8 9"],
    ['Pouco ar', 'Quanto mais agudo, menor o movimento. Se travar, recomece sem o bend.'],
  ], 'drill:g-agudo-blues', BENDING, 'gaita primeira posição blues agudo bends soprados'],
  [5, 'g-quinta-li', 'Quinta posição', 'Achar um tom menor sem bends', [
    ['Mi menor na gaita em Dó', 'Comece e termine no 2 soprado. As notas de cima já estão prontas.', '2 -2 -3 -4 5'],
    ['Triste e simples', 'Boa para melodias menores quando a terceira posição fica aguda demais.'],
  ], 'drill:g-quinta', POSITIONS, 'gaita quinta posição mi menor'],
  [5, 'g-menor-livre', 'Improvisar em tom menor', 'Criar frases sobre uma base em Ré menor', [
    ['A casa é o −4', 'Descanse nele no começo e no fim. Entre os dois, passeie.', '-4 5 -5 6 -6'],
    ['Repita com uma mudança', 'Toque uma frase, repita trocando só a última nota. Já é improviso.'],
  ], 'jam:menor', POSITIONS, 'improvisar terceira posição gaita ré menor'],
  [5, 'g-overblow-frase', 'Overblow na frase', 'Subir de Lá a Si sem buraco', [
    ['A nota que faltava', 'Entre o −6 e o −7 existe um Si bemol. O overblow no 6 o encaixa.', '-6 6o -7'],
    ['Só quando estiver firme', 'Treine o som isolado antes. Dentro da frase, ele precisa sair sem ataque forte.'],
  ], 'drill:g-overblow-escala', OVER, 'gaita overblow 6 escala cromática'],
  [5, 'g-wayfaring', 'Wayfaring Stranger', 'Contar uma história com a gaita', [
    ['Ouça a letra', 'É um canto de viagem, em tom menor. Pense na frase como fala, com pausas.'],
    ['Do seu jeito', 'Escolha onde entra um vibrato, uma mão aberta ou um bend. Grave e compare duas versões.'],
  ], 'song:wayfaring', POSITIONS, 'wayfaring stranger gaita diatônica'],
  [4, 'g-tapa', 'O tapa de língua', 'Dar corpo ao começo de cada nota', [
    ['Primeiro o acorde', 'Sopre três furos com a nota da melodia na ponta direita da boca.', '2+3+4'],
    ['Depois o tapa', 'A língua cai sobre os outros dois e só a melodia continua. O acorde dura um estalo.', '2+3+4*150 4*700 3+4+5*150 5*700'],
  ], 'drill:g-tapa-nota', SOURCE.tongueHarp, 'tongue slap gaita como fazer', ['A língua ficou chata, sem entrar nos furos']],
  [4, 'g-puxada', 'A puxada', 'Soltar um acorde como um golpe', [
    ['Tape tudo', 'Depois da nota, cubra todos os furos com a língua por um instante. O ar se acumula atrás dela.', '-4*600'],
    ['Solte', 'Recolha a língua de uma vez. O acorde sai com estalo, melhor puxando do que soprando.', '-4*600 -1+-2+-3*300'],
  ], 'drill:g-solta-acorde', SOURCE.tongueHarp, 'pull off língua gaita blues'],
])
