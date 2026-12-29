import { drills, lessons } from '../mais/make.ts'
import { SOURCE as S } from '../mais/fontes.ts'
import type { Jam, Theme } from '../types.ts'

export const HARP_THEME_DRILLS = drills([
  // Blues
  ['tg-fundamentais', 'segunda', 'A nota de cada acorde', 'Sol no 2 aspirado, Dó no 4 soprado, Ré no 4 aspirado.', '-2*900 -2*900 4*900 -2*900 -4*900 4*900 -2*900 -4*900'],
  ['tg-acordes-blues', 'acordes', 'Os acordes do blues', 'Puxe três furos para o primeiro acorde, sopre três para o segundo.', '-1+-2+-3 -1+-2+-3 1+2+3 -1+-2+-3 -1 1+2+3 -1+-2+-3 -1'],
  ['tg-riff', 'blues', 'Pergunta, pergunta, resposta', 'A primeira frase volta igual. A terceira é que fecha.', "-2 -3' 4 -4 4 -3' -2 -2 -3' 4 -4 4 -3' -2 -4 4 -3' -2 -1"],
  ['tg-boogie', 'segunda', 'Linha de boogie', 'O mesmo desenho sobe e desce, primeiro em Sol, depois em Dó.', '-2 -3 -4 5 -4 -3 -2 4 5 6 -6 6 5 4 -2'],
  // Bends
  ['tg-canal', 'aspirar', 'Longas nos furos do meio', 'Som cheio, garganta solta, nariz fechado.', '-4*1400 -5*1400 -6*1400 -4*1800'],
  ['tg-chora', 'bends', 'Desce, espera, volta', 'Segure o fundo antes de soltar. A volta também é lenta.', "-4 -4'*700 -4 -6 -6'*700 -6 -4 -4'*700 -4*900"],
  ['tg-segura', 'bends', 'Nascer dobrado', 'Pare só o ar. A boca fica no lugar e a nota renasce lá embaixo.', "-4'*800 -4'*800 -4 -6'*800 -6'*800 -6 -4'*1100"],
  ['tg-barbatana', 'bends', 'Do sopro direto ao bend', 'Entre o sopro e o bend não pode aparecer a nota solta.', "4 -4' 4 -4' 4 6 -6' 6 -6' 6"],
  ['tg-tres-degraus', 'bends-fundos', 'A escada do furo 3', 'Um degrau de cada vez: Si, Si bemol, Lá, Lá bemol.', "-3 -3' -3 -3'' -3 -3''' -3 -3'*800 -3''*800 -3"],
  ['tg-um', 'bends-fundos', 'O fundo do furo 1', 'Boca grande por dentro e pouco ar.', "-1 -1' -1 1 -1' -1 -2 -1 -1' -1*900"],
  // Folk
  ['tg-cinco-campo', 'escala', 'Cinco notas do campo', 'Dó, Ré, Mi, Sol e Lá. Pule o 5 aspirado.', '4 -4 5 6 -6 7 -6 6 5 -4 4'],
  ['tg-saltos-limpos', 'saltos', 'Saltos no mesmo ar', 'Deslize a gaita, não a cabeça. O furo do meio não pode soar.', '4 6 4 6 -6 6 4 5 7 6 4*900'],
  ['tg-bordao', 'acordes', 'Dois furos, uma nota parada', 'O Sol fica embaixo, soprando o 3 ou puxando o 2.', '3+4 -2+-3 3+4 -2+-3 3+4 3+4 -2+-3 3+4'],
  // Brasil
  ['tg-mixo', 'segunda', 'Sol com Fá natural', 'Do 6 ao 9 a escala sai inteira, sem nenhum bend.', '6 -6 -7 7 -8 8 -9 9 -9 8 -8 7 -7 -6 6'],
  ['tg-apoio', 'segunda', 'Subir e pousar na sétima', 'O 5 aspirado é o descanso da pergunta. O 2, o da resposta.', '-2 -3 -4 -5*900 5 -4 -5 5 -4 -3 -2*900'],
  ['tg-fole', 'articulacao', 'Jogo de fole', 'Quatro toques iguais em cada nota, com a língua leve.', '-4 -4 -4 -4 4 4 4 4 -3 -3 -3 -3 -2*900'],
  ['tg-tercas-baiao', 'acordes', 'Resposta em terças', 'Dois furos vizinhos por vez, como a mão direita da sanfona.', '-4+-5 4+5 -2+-3 4+5 -4+-5 5+6 -4+-5 4+5 -2+-3'],
  ['tg-tres-tons', 'saltos', 'O mesmo desenho em três tons', 'Dó maior, Lá menor e Fá maior. Só muda o ponto de partida.', '4 5 6 5 4 -6 7 8 7 -6 -5 -6 7 -6 -5 4 5 6*900'],
  // Tom menor
  ['tg-re-casa', 'terceira', 'De Ré a Ré', 'Saia do 4 aspirado e chegue no 8 aspirado.', '-4 5 -5 6 -6 -7 7 -8 7 -7 -6 6 -5 5 -4'],
  ['tg-cinco-menor', 'terceira', 'Cinco notas em Ré menor', 'Ré, Fá, Sol, Lá e Dó. Nenhuma briga com a base.', '-4 -5 6 -6 7 -8 7 -6 6 -5 -4'],
  ['tg-saltos-re', 'terceira', 'Do 4 ao 6, do 6 ao 8', 'Três furos aspirados, um pulado entre cada.', '-4 -6 -4 -6 -8 -6 -8 -6 -4 -5 -4'],
  ['tg-la-menor', 'agudos', 'Lá menor no alto', 'Do 6 aspirado ao 10 aspirado, sem bend.', '-6 -7 7 -8 8 -9 9 -10 9 -9 8 -8 7 -7 -6'],
])

export const HARP_THEME_JAMS: Record<string, Jam> = {
  'g-rapida': { chords: 'G7 C7 G7 G7 C7 C7 G7 G7 D7 C7 G7 D7', bpm: 96, notes: "-2 -3' 4 -4' -4 -5 6", tip: 'Ouça a mudança já no segundo compasso e volte com ela.' },
  'g-folk': { chords: 'C C F C C G7 C C', bpm: 96, notes: '4 -4 5 6 -6 7', tip: 'Cinco notas e uma ideia curta. Repita antes de mudar.' },
  'g-baiao': { chords: 'G7 G7 C7 G7 G7 F G7 G7', bpm: 100, notes: '-2 -3 4 -4 5 -5 6', tip: 'Pergunte pousando no 5 aspirado, responda pousando no 2.' },
}

export const HARP_THEME_LESSONS = lessons('gaita', [
  // Blues de 12 compassos
  [3, 'tg-mapa', 'O mapa dos 12 compassos', 'Saber em que acorde a música está', [
    ['Três acordes', 'Na gaita em Dó, o blues mora em Sol. O segundo acorde é Dó e o terceiro é Ré. Cada um tem a sua nota de descanso.', '-2*1200 4*1200 -4*1200'],
    ['A conta', 'Quatro compassos em Sol, dois em Dó, dois em Sol. Depois um em Ré, um em Dó e dois para voltar.'],
    ['Pise na nota', 'Toque só a nota de cada acorde. Parece pouco, mas é ela que impede você de se perder.', '-2*900 4*900 -2*900 -4*900 4*900 -2*900'],
  ], 'drill:tg-fundamentais', S.twelve, 'blues 12 compassos gaita segunda posição acordes'],
  [3, 'tg-acordes', 'Acordes que acompanham', 'Sustentar o blues sem melodia', [
    ['Puxar é o acorde um', 'Os furos 1, 2 e 3 aspirados juntos dão Sol. Os mesmos furos soprados dão Dó.', '-1+-2+-3*900 1+2+3*900'],
    ['No Ré, só o 1', 'O terceiro acorde não cabe inteiro na gaita. Toque o 1 aspirado sozinho e deixe o resto para a banda.', '-1*900 1+2+3*900 -1+-2+-3*900'],
    ['Boca maior, ar igual', 'Três furos pedem a boca aberta, não mais força.'],
  ], 'drill:tg-acordes-blues', S.bluesHarp, 'gaita blues acompanhamento acordes 1 2 3', ['A boca cobriu os três furos sem apertar']],
  [3, 'tg-shuffle', 'O balanço do shuffle', 'Tocar duas notas por batida, longa e curta', [
    ['Não são iguais', 'A primeira nota de cada batida dura mais ou menos o dobro da segunda. Compare com as duas iguais.', '-2*300 -2*300 -2*300 -2*300 -2*400 -2*200 -2*400 -2*200'],
    ['Diga antes', '"Tuum-tá, tuum-tá." Quando a boca balança sozinha, a gaita acompanha.', "-2*400 -2*200 -3*400 -3*200 4*400 4*200 -4*600"],
    ['Agora com as mãos', 'Bata o começo de St. James Infirmary. O primeiro par já é assim: uma longa e uma bem curta.'],
  ], 'tap:james', S.swing, 'ritmo shuffle blues gaita'],
  [3, 'tg-riff-li', 'Um riff, três acordes', 'Tocar a mesma frase no blues inteiro', [
    ['Repetir é a regra', 'Muito blues tem três frases: uma, a mesma de novo e a resposta.', "-2 -3' 4 -4 4 -3' -2"],
    ['A resposta desce', 'A terceira frase começa alto e termina embaixo, no 1.', "-4 4 -3' -2 -1*900"],
    ['Não mude nada', 'O acorde muda por baixo e faz a mesma frase soar diferente. Confie nisso.'],
  ], 'drill:tg-riff', S.bluesHarp, 'riff de blues gaita segunda posição iniciante'],
  [3, 'tg-boogie-li', 'Linha de boogie', 'Andar pelo acorde como um baixo', [
    ['Sobe e volta', 'Sol, Si, Ré, Mi e volta. Quatro notas bastam para um baixo de boogie.', '-2 -3 -4 5 -4 -3'],
    ['O mesmo desenho em Dó', 'Quando o acorde muda, comece no 4 soprado e faça o mesmo caminho.', '4 5 6 -6 6 5'],
  ], 'drill:tg-boogie', S.bluesHarp, 'boogie woogie gaita linha de baixo'],
  [4, 'tg-rapida-li', 'A mudança rápida', 'Improvisar em outro mapa de 12', [
    ['Dó já no segundo', 'Alguns blues visitam o Dó no segundo compasso e voltam. Chama mudança rápida.', '-2*900 4*900 -2*900'],
    ['Toque menos', 'Uma frase de dois compassos, dois de silêncio. É o silêncio que faz ouvir a mudança.'],
  ], 'jam:g-rapida', S.twelve, 'blues quick change gaita improviso'],

  // Bends passo a passo
  [3, 'tg-canal-li', 'O canal do bend', 'Achar o lugar da língua que dobra a nota', [
    ['Sem a gaita', 'Puxe o ar sussurrando "kuh". O fundo da língua sobe e quase encosta no céu da boca. É esse estreito que vai dobrar a nota.'],
    ['Primeiro, cheia', 'O bend nasce de uma nota boa. Puxe o 4 com som largo e a garganta solta.', '-4*1800'],
    ['Do "i" para o "u"', 'Na nota longa, passe de "iii" para "uuu". Se o som escurecer, a língua achou o caminho.', '-4*1500 -5*1500 -6*1500'],
  ], 'drill:tg-canal', S.firstBend, 'primeiro bend gaita posição da língua', ['O ar não escapou pelo nariz', 'A garganta ficou solta']],
  [3, 'tg-chora-li', 'Desce, espera, volta', 'Controlar a descida e a subida', [
    ['Três tempos', 'Nota solta, nota dobrada, nota solta. Tudo em um só ar.', "-4*600 -4'*900 -4*600"],
    ['As mãos choram junto', 'Feche a concha enquanto dobra e abra quando soltar. O som parece um choro.'],
    ['Devagar', 'Se a nota despenca, a língua correu. Imagine a altura escorregando, não caindo.', "-6*600 -6'*900 -6*600"],
  ], 'drill:tg-chora', S.middleBend, 'bend gaita furo 4 subir e descer', ['A concha fechou na descida e abriu na volta']],
  [4, 'tg-segura-li', 'Nascer dobrado', 'Começar a nota já no fundo do bend', [
    ['Pare só o ar', 'Dobre, segure e prenda a respiração. Língua, lábios e queixo não se mexem.', "-4*500 -4'*900 z*400"],
    ['Volte a puxar', 'O ar recomeça e a nota já sai dobrada. Se saiu solta, a boca mudou.', "-4'*900 z*300 -4'*900"],
  ], 'drill:tg-segura', S.middleBend, 'começar nota com bend gaita exercício', ['Só a respiração parou, a boca não']],
  [4, 'tg-barbatana-li', 'Do sopro direto ao bend', 'Cair no bend sem passar pela nota solta', [
    ['Dois lugares para a língua', 'Baixa no sopro, alta no bend. Troque a língua junto com o ar.', "4 -4' 4"],
    ['Escute o intruso', 'Se aparecer um Ré antes do Ré bemol, você dobrou tarde.', "-4 -4' 4 -4'"],
    ['No 6 é igual', 'O lugar da língua fica mais à frente e mais estreito.', "6 -6' 6"],
  ], 'drill:tg-barbatana', S.middleBend, 'exercício bend gaita sopro aspirado furo 4'],
  [4, 'tg-tres-li', 'A escada do furo 3', 'Achar os três degraus do furo mais fundo', [
    ['Três notas escondidas', 'O 3 aspirado desce de Si até Lá bemol. Nenhum outro furo vai tão longe.', "-3 -3' -3'' -3'''"],
    ['Ouça o alvo antes', 'Aqui o ouvido manda. Toque a demonstração, cante a nota e só depois procure.', "-3''*1500"],
    ['Mais fundo, mais atrás', 'Para descer, leve a língua para trás e abra a garganta. Força não ajuda.'],
  ], 'drill:tg-tres-degraus', S.bendHoles, 'bend furo 3 gaita afinação', ['Cantei a nota antes de tocar']],
  [4, 'tg-um-li', 'O fundo do furo 1', 'Dobrar a nota mais grave da gaita', [
    ['Boca de caverna', 'Nota grave pede espaço. Baixe o queixo e leve a língua para trás, como em um "ó" grande.', '-1*1200'],
    ['Só meio tom', 'O 1 desce um degrau. É a nota azul mais grave do blues em Sol.', "-1 -1' -1"],
  ], 'drill:tg-um', S.bendSteps, 'bend furo 1 gaita grave'],
  [5, 'tg-rising', 'House of the Rising Sun', 'Usar o bend dentro de uma canção', [
    ['Bend a serviço da melodia', 'Aqui o bend não enfeita: sem ele, a nota da canção não existe. Acerte a altura antes da emoção.'],
    ['Leia o caminho', 'Procure os apóstrofos na tablatura. Treine só esses compassos antes de tocar inteira.'],
  ], 'song:rising', S.techniques, 'house of the rising sun gaita tablatura'],

  // Folk, mãos e trem
  [2, 'tg-cinco-campo-li', 'Cinco notas do campo', 'Achar as notas que nunca brigam', [
    ['Duas a menos', 'Tire o Fá e o Si da escala de Dó. Sobram cinco notas que servem em quase toda canção folk.', '4 -4 5 6 -6 7'],
    ['O pulo do 5', 'Suba do 5 para o 6 sem encostar no 5 aspirado. É o único buraco da escala.', '5 6 -6 6 5'],
  ], 'drill:tg-cinco-campo', S.penta, 'escala pentatônica maior gaita folk'],
  [2, 'tg-saltos-li', 'Saltos no mesmo ar', 'Ir do 4 ao 6 sem sujar', [
    ['A frase começa num pulo', 'Muita melodia folk salta do 4 para o 6 soprado. O ar é o mesmo: só a gaita anda.', '4 6 4 6'],
    ['Silêncio no meio', 'Alivie o ar por um instante ao passar pelo 5. O ouvido nem percebe.', '4 6 -6 6'],
  ], 'drill:tg-saltos-limpos', S.folkHarp, 'saltos gaita primeira posição folk', ['A cabeça ficou parada, quem andou foi a gaita']],
  [3, 'tg-bordao-li', 'Uma nota que não para', 'Fazer a melodia andar sobre um bordão', [
    ['O Sol dos dois lados', 'O 3 soprado e o 2 aspirado são a mesma nota. Dá para mantê-la sem parar, soprando ou puxando.', '3 -2 3 -2'],
    ['A melodia por cima', 'Some o furo da direita: 3 e 4 soprados, 2 e 3 aspirados. O Sol fica, a outra nota canta.', '3+4 -2+-3 3+4'],
  ], 'drill:tg-bordao', S.company, 'gaita bordão drone duas notas'],
  [3, 'tg-roda-folk', 'Roda de cinco notas', 'Inventar sobre uma base folk', [
    ['Uma ideia curta', 'Três ou quatro notas. Toque, espere, repita. Só então mude o final.', '5 6 -6*900'],
    ['Termine em casa', 'O 4 e o 7 soprados são Dó. Pousar neles soa como ponto final.', '6 5 -4 4*1200'],
  ], 'jam:g-folk', S.penta, 'improviso gaita folk pentatônica iniciante'],
  [3, 'tg-river', 'Red River Valley', 'Juntar melodia, mãos e respiração', [
    ['Primeiro, seca', 'Toque sem enfeite nenhum. Descubra onde cada frase respira.'],
    ['Depois, com as mãos', 'Nas notas longas, abra e feche a concha devagar. Só nelas.'],
  ], 'song:river', S.folkHarp, 'red river valley gaita tablatura', ['A concha só trabalhou nas notas longas']],

  // Choro, baião e roda
  [3, 'tg-mixo-li', 'Sol com Fá natural', 'Tocar a escala que dá cor ao baião', [
    ['Uma nota abaixo', 'O baião gosta da escala maior com a sétima abaixada. Em Sol, isso pede Fá natural, e a gaita em Dó já vem assim.', '6 -6 -7 7 -8 8 -9 9'],
    ['Do 6 ao 9', 'Nessa região a escala está completa, sem nenhum bend.', '9 -9 8 -8 7 -7 -6 6'],
  ], 'drill:tg-mixo', S.baiaoWiki, 'escala mixolídia baião gaita diatônica'],
  [3, 'tg-apoio-li', 'Subir e pousar na sétima', 'Montar uma pergunta de cantoria', [
    ['Suba pelo acorde', 'Sol, Si, Ré e a sétima, Fá. Pare nela: a frase fica no ar.', '-2 -3 -4 -5*1200'],
    ['Agora responda', 'Desça pelas notas vizinhas até o Sol.', '-5 5 -4 -3 -2*1200'],
  ], 'drill:tg-apoio', S.baiao, 'melodia de baião modo mixolídio frase'],
  [3, 'tg-fole-li', 'Jogo de fole', 'Repetir a nota com balanço', [
    ['A mesma nota, quatro vezes', 'O sanfoneiro sacode o fole e a nota vira ritmo. Na gaita, quem sacode é a língua: "tacataca".', '-4*150 -4*150 -4*150 -4*150 4*150 4*150 4*150 4*150'],
    ['Três, três, dois', 'Acentue a primeira, a quarta e a sétima. Oito notas do mesmo tamanho ganham molejo.', '-4*150 4*150 4*150 -4*150 4*150 4*150 -4*150 4*150'],
  ], 'drill:tg-fole', S.baiao, 'resfolego sanfona gaita notas repetidas', ['A língua ficou leve e a garganta, solta']],
  [3, 'tg-tercas-baiao-li', 'Resposta em terças', 'Tocar duas notas como uma sanfona', [
    ['Dois furos vizinhos', 'Lado a lado, no mesmo ar, eles quase sempre formam uma terça.', '-4+-5 4+5 -2+-3'],
    ['Só na resposta', 'Pergunte com uma nota e responda com duas. O contraste é o que faz soar grande.', '-5 5 -4 z*300 -4+-5 4+5 -2+-3*900'],
  ], 'drill:tg-tercas-baiao', S.baiao, 'gaita duas notas terças forró'],
  [2, 'tg-sincope', 'A síncope brasileira', 'Sentir a nota que cai entre as batidas', [
    ['Curta, longa, curta', 'A nota mais longa fica no meio, fora da batida. É esse deslocamento que balança.', '6*150 6*300 6*150 6*300 6*300'],
    ['O pé não muda', 'Quem balança é a mão. O pé continua reto, senão não há contra o que balançar.'],
    ['Bata o Samba Lelê', 'Cante baixinho enquanto bate. A letra já traz o ritmo certo.'],
  ], 'tap:lele', S.syncopation, 'síncope brasileira ritmo explicação'],
  [4, 'tg-roda-baiao', 'Roda de baião', 'Improvisar perguntas e respostas', [
    ['Dois compassos cada', 'Dois para perguntar, pousando no 5 aspirado. Dois para responder, pousando no 2.', '-3 4 -4 -5*900 z*300 5 -4 -3 -2*900'],
    ['Repita sem medo', 'Quem dança quer reconhecer a frase. Três ideias rendem a música inteira.'],
  ], 'jam:g-baiao', S.baiao, 'base de baião para improvisar gaita'],
  [4, 'tg-tres-tons-li', 'Choro: três partes, três tons', 'Levar um desenho para outro tom', [
    ['A forma do choro', 'O choro tradicional tem três partes. Cada uma mora em um tom parente do primeiro, e a primeira sempre volta.', '4 5 6 5 4*900'],
    ['O parente menor', 'O mesmo desenho começando no 6 aspirado fica em Lá menor.', '-6 7 8 7 -6*900'],
    ['O parente de cima', 'E no 5 aspirado, em Fá maior. O caminho é parecido, a cor é outra.', '-5 -6 7 -6 -5*900'],
  ], 'drill:tg-tres-tons', S.choro, 'choro forma três partes modulação'],
  [5, 'tg-lua', 'Lua Branca', 'Cantar uma melodia de Chiquinha Gonzaga', [
    ['Voz de seresta', 'A melodia respira como quem canta. Ligue as notas e use o ar todo da frase.'],
    ['Os bends são a melodia', 'O 6 e o 3 dobrados são notas da canção. Treine esses compassos sozinhos e bem devagar.'],
  ], 'song:lua', S.choroPt, 'lua branca chiquinha gonzaga gaita'],

  // Canções em tom menor
  [3, 'tg-re-casa-li', 'O Ré vira a casa', 'Tocar uma escala menor sem bend', [
    ['Mesmas notas, outro começo', 'Comece no 4 aspirado e suba até o 8 aspirado. A gaita em Dó passa a soar em Ré menor.', '-4 5 -5 6 -6 -7 7 -8'],
    ['Pouse no Ré', 'É o descanso que faz o tom. Termine as frases no 4, no 1 ou no 8 aspirados.', '-5 5 -4*1200'],
  ], 'drill:tg-re-casa', S.positions, 'terceira posição gaita escala dórica'],
  [3, 'tg-sailor', 'Drunken Sailor', 'Ouvir uma canção de marinheiro em modo menor', [
    ['Dois acordes, dois lugares', 'A primeira frase mora em Ré. A segunda desce um degrau, para Dó, e a terceira volta.'],
    ['Peso no começo', 'Era canção de puxar corda. A força cai na primeira batida de cada compasso.'],
  ], 'song:sailor', S.thirdHarp, 'drunken sailor gaita tablatura'],
  [3, 'tg-cinco-menor-li', 'Cinco notas em Ré menor', 'Ter notas seguras para inventar', [
    ['Ré, Fá, Sol, Lá, Dó', 'São as notas que combinam com qualquer acorde de uma música em Ré menor.', '-4 -5 6 -6 7'],
    ['Do sopro ao aspirado', 'Só o 6 e o 7 são soprados. Use essas duas para devolver ar.', '-4 -5 6 -6 7 -8'],
  ], 'drill:tg-cinco-menor', S.penta, 'pentatônica menor terceira posição gaita'],
  [4, 'tg-saltos-re-li', 'Do 4 ao 6, do 6 ao 8', 'Saltar pelos furos aspirados', [
    ['Um furo de folga', 'Ré, Lá e o Ré de cima. Entre eles sobra sempre um furo.', '-4 -6 -8'],
    ['A boca já sabe', 'Meça a distância com a gaita parada, sem som. Depois feche os olhos e confira.', '-4 -6 -4 -8 -6 -4'],
  ], 'drill:tg-saltos-re', S.thirdHarp, 'saltos terceira posição gaita furos 4 6 8'],
  [4, 'tg-la-menor-li', 'Lá menor no alto', 'Conhecer a quarta posição', [
    ['Do 6 ao 10', 'Do 6 aspirado ao 10 aspirado há uma escala de Lá menor completa.', '-6 -7 7 -8 8 -9 9 -10'],
    ['Pouco ar', 'Do 7 para cima as palhetas são curtas. Metade do ar rende o dobro do som.', '9 -9 8 -8 7 -7 -6*900'],
  ], 'drill:tg-la-menor', S.positions, 'quarta posição gaita lá menor'],
  [4, 'tg-koro', 'Korobeiniki', 'Acelerar uma dança russa', [
    ['Reconhece?', 'É a canção que ficou famosa em um jogo de blocos. Vai do 6 ao 10 aspirado, em Lá menor.'],
    ['Lento e igual', 'A graça está em acelerar aos poucos. Só dá certo se começar com todas as notas do mesmo tamanho.'],
  ], 'song:korobeiniki', S.positions, 'korobeiniki gaita tablatura'],
])

export const HARP_THEMES: Theme[] = [
  {
    id: 'folk', instrument: 'gaita', name: 'Folk, mãos e trem', level: 2, art: 'a-ferrovia-manet',
    text: 'O som de estrada: trem, bordão, mãos que abrem e fecham e canções de fogueira.',
    lessons: ['acordes-trem', 'tg-cinco-campo-li', 'tg-saltos-li', 'vibrato-maos', 'tg-bordao-li', 'tg-roda-folk', 'g-melodia-acorde', 'tg-river'],
    able: ['Imitar um trem com acordes', 'Manter uma nota parada sob a melodia', 'Fazer uma nota longa tremular com as mãos', 'Inventar com cinco notas'],
    songs: ['river', 'range', 'mountain'],
  },
  {
    id: 'blues', instrument: 'gaita', name: 'Blues de 12 compassos', level: 3, art: 'terraco-do-cafe',
    text: 'O mapa, o balanço e as frases para entrar em qualquer roda de blues.',
    lessons: ['segunda-posicao', 'tg-mapa', 'tg-acordes', 'tg-shuffle', 'tg-riff-li', 'tg-boogie-li', 'doze-compassos', 'g-volta-li', 'tg-rapida-li'],
    able: ['Saber em que compasso o blues está', 'Acompanhar outra pessoa com acordes', 'Balançar no shuffle', 'Improvisar dois mapas de 12 compassos'],
    songs: ['james', 'careless', 'nobody'],
  },
  {
    id: 'bends', instrument: 'gaita', name: 'Bends passo a passo', level: 3, art: 'fuji-raio',
    text: 'Da posição da língua ao bend afinado dentro de uma canção.',
    lessons: ['tg-canal-li', 'primeiro-bend', 'tg-chora-li', 'tg-segura-li', 'tg-barbatana-li', 'bends-graves', 'tg-tres-li', 'tg-um-li', 'tg-rising'],
    able: ['Dobrar os furos 1, 2, 3, 4 e 6', 'Começar uma nota já dobrada', 'Parar em cada degrau do furo 3', 'Usar o bend como nota de melodia'],
    songs: ['rising', 'careless', 'foggy'],
  },
  {
    id: 'brasil', instrument: 'gaita', name: 'Baião, samba e choro', level: 3, art: 'baia-de-botafogo',
    text: 'A gaita como sanfona de bolso: sétima abaixada, terças e síncope.',
    lessons: ['tg-sincope', 'tg-mixo-li', 'tg-apoio-li', 'tg-fole-li', 'tg-tercas-baiao-li', 'tg-roda-baiao', 'tg-tres-tons-li', 'tg-lua'],
    able: ['Tocar no modo do baião sem bend', 'Responder em terças, como uma sanfona', 'Sentir a síncope com o pé firme', 'Levar uma frase para três tons'],
    songs: ['lele', 'bahia', 'lua'],
  },
  {
    id: 'menor', instrument: 'gaita', name: 'Canções em tom menor', level: 3, art: 'lua-takanawa',
    text: 'Marinheiros, feiras antigas e danças russas na mesma gaita em Dó.',
    lessons: ['tg-re-casa-li', 'tg-sailor', 'tg-cinco-menor-li', 'tg-saltos-re-li', 'g-scarborough', 'tg-la-menor-li', 'tg-koro', 'improvisar'],
    able: ['Tocar em Ré menor e em Lá menor', 'Escolher a casa certa para uma canção triste', 'Saltar pelos furos aspirados', 'Improvisar em tom menor'],
    songs: ['korobeiniki', 'scarborough', 'wayfaring'],
  },
]
