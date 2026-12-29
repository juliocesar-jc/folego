import { drills, lessons } from '../mais/make.ts'
import { SOURCE as S } from '../mais/fontes.ts'
import type { Jam, Theme } from '../types.ts'

export const KEYS_THEME_DRILLS = drills([
  // Acordes e mão esquerda
  ['te-duas-maos', 'e-acordes', 'Baixo e resto do acorde', 'A esquerda toca uma tecla, a direita responde com duas.', 'C4@1 E4@1+G4@3 F3@5 A3@1+C4@3 G3@4 B3@1+D4@3 C4@1 E4@1+G4@3'],
  ['te-um-cinco', 'e-acordes', 'Fundamental e quinta', 'A nota do acorde e a quinta tecla branca, contando a partir dela.', 'C4@1 G3@4 C4@1 G3@4 F3@5 C4@1 F3@5 C4@1 G3@5 D4@1 G3@5 D4@1 C4@2*900'],
  ['te-nota-fica', 'e-acordes', 'A nota que fica', 'Em cada troca, um dedo continua na mesma tecla.', 'C4@1+E4@3+G4@5 C4@1+F4@3+A4@5 C4@1+E4@3+G4@5 B3@1+D4@2+G4@5 C4@1+E4@3+G4@5'],
  ['te-quebrado', 'e-acordes', 'Acorde quebrado', 'Grave, aguda, do meio, aguda. O ar é um só.', 'C4@1 G4@5 E4@3 G4@5 C4@1 G4@5 E4@3 G4@5 B3@1 G4@5 D4@2 G4@5 C4@1 G4@5 E4@3 G4@5'],
  ['te-baixo-melodia', 'e-acordes', 'Baixo e melodia', 'Uma tecla em cada mão, no mesmo sopro.', 'C4@1+E4@1 C4@1+G4@3 F3@5+A4@2 F3@5+C5@4 G3@4+B4@3 G3@4+D5@5 C4@1+C5@4*900'],
  ['te-dois-cinco', 'e-acordes', 'Dois, cinco, um', 'O Fá espera parado enquanto o Dó desce para o Si.', 'D4@1+F4@2+C5@5 D4@1+F4@2+B4@4 C4@1+E4@2+B4@4 C4@1+E4@2+C5@5 D4@1+F4@2+C5@5 D4@1+F4@2+B4@4 C4@1+E4@2+C5@5'],
  // Reggae e dub
  ['te-contratempo', 'e-acordes', 'Entre as batidas', 'Acordes curtíssimos. O pé bate, a mão responde.', 'A4@1+C5@3+E5@5 A4@1+C5@3+E5@5 A4@1+C5@3+E5@5 A4@1+C5@3+E5@5 G4@1+B4@3+D5@5 G4@1+B4@3+D5@5 G4@1+B4@3+D5@5 G4@1+B4@3+D5@5 A4@1+C5@3+E5@5'],
  ['te-baixo-reggae', 'e-saltos', 'Linha de baixo', 'Fundamental, fundamental, quinta. Deixe ar entre elas.', 'A3@5 A3@5 E4@1 A3@5 A3@5 E4@1 G3@5 G3@5 D4@1 G3@5 G3@5 D4@1 A3@5*900'],
  ['te-espaco', 'e-improviso', 'Frase e silêncio', 'Três notas, uma longa, e só então a próxima ideia.', 'A4@1 C5@2 E5@4*1000 D5@3 C5@2 A4@1*1200 E5@4 D5@3 A4@1*1400'],
  ['te-dobrar', 'e-dinamica', 'Tecla pela metade', 'Solte a tecla bem devagar enquanto sopra um pouco mais.', 'A4@1*1600 C5@3*1600 E5@5*1800'],
  // Valsa e choro
  ['te-tum-tcha', 'e-acordes', 'Tum, tchá, tchá', 'Uma grave e dois acordes leves.', 'C4@1 E4@1+G4@3 E4@1+G4@3 G3@4 B3@1+D4@3 B3@1+D4@3 F3@5 A3@1+C4@3 A3@1+C4@3 C4@1 E4@1+G4@3 E4@1+G4@3'],
  ['te-valsa-menor', 'e-acordes', 'Valsa em Lá menor', 'O Sol sustenido aparece no segundo acorde e puxa de volta.', 'A3@5 C4@1+E4@3 C4@1+E4@3 E4@1 G#4@2+B4@4 G#4@2+B4@4 A3@5 C4@1+E4@3 C4@1+E4@3 A3@5*900'],
  ['te-baixaria', 'e-polegar', 'Baixaria', 'O grave anda de degrau em degrau entre um acorde e outro.', 'C4@5 B3@4 A3@3 G3@2 F3@1 G3@2 A3@3 B3@4 C4@5 C4@5 D4@1 E4@2 F4@3 G4@4 C4@1'],
  ['te-tres-tons', 'e-saltos', 'Um desenho, três tons', 'Dó maior, Lá menor e Fá maior com a mesma forma de mão.', 'C4@1 E4@3 G4@5 E4@3 C4@1 A4@1 C5@3 E5@5 C5@3 A4@1 F4@1 A4@3 C5@5 A4@3 F4@1'],
  // Sopro e dedos
  ['te-leve', 'e-cinco', 'Tecla leve', 'A nota soa antes de a tecla chegar ao fundo. Use só o necessário.', 'C4@1 D4@2 E4@3 F4@4 G4@5 F4@4 E4@3 D4@2 C4@1 E4@3 G4@5 E4@3 C4@1'],
  ['te-um-descansa', 'e-articulacao', 'Um trabalha, o outro descansa', 'Quatro toques com a língua e a tecla parada. Depois, quatro teclas e o ar parado.', 'E4@3 E4@3 E4@3 E4@3 C4@1 D4@2 E4@3 F4@4 G4@5 G4@5 G4@5 G4@5 F4@4 E4@3 D4@2 C4@1'],
  ['te-silabas', 'e-articulacao', 'Ta, da, ga', 'Três consoantes, três começos. A tecla não muda.', 'C4@1 C4@1 C4@1 D4@2 D4@2 D4@2 E4@3 E4@3 E4@3 F4@4 F4@4 F4@4 C4@1*900'],
  ['te-cresce', 'e-dinamica', 'Crescer e sumir', 'Do quase nada ao cheio e de volta, em um ar só.', 'C4@1*2600 E4@3*2600 G4@5*3000'],
  ['te-ua', 'e-dinamica', 'Uá, uá', 'A língua fecha e abre a entrada do bocal, como uma surdina.', 'E4@3*900 G4@5*900 E4@3*900 D4@2*900 C4@1*1200'],
  ['te-nariz', 'e-sopro', 'Uma nota que não acaba', 'Encha as bochechas antes de precisar delas.', 'G4@3*4000 E4@3*5000'],
])

export const KEYS_THEME_JAMS: Record<string, Jam> = {
  'e-quatro': { chords: 'C G Am F C G F C', bpm: 76, notes: '', tip: 'Um acorde por compasso. Troque no silêncio entre dois sopros.' },
  'e-skank': { chords: 'Am Am G G Am Am G Am', bpm: 74, notes: '', tip: 'Acorde curto, entre as batidas. O resto é silêncio.' },
  'e-dub': { chords: 'Am G Am G Am G Em Am', bpm: 70, notes: 'A4 C5 D5 E5 G5', tip: 'Uma frase, um compasso vazio. Finja que há eco.' },
}

export const KEYS_THEME_LESSONS = lessons('escaleta', [
  // Acordes e mão esquerda
  [3, 'te-mesa', 'Na mesa, com o tubo', 'Liberar a mão esquerda para tocar', [
    ['Deite a escaleta', 'Sentado, apoie o instrumento na mesa ou no colo e use o tubo comprido. Agora as duas mãos alcançam as teclas, e os olhos também.'],
    ['Esquerda no grave', 'Ela toca a nota que dá nome ao acorde. A direita completa com as outras duas.', 'C4 E4+G4 F3 A3+C4'],
    ['Um sopro para cada', 'Baixo, resposta. Baixo, resposta. O ar pulsa junto.'],
  ], 'drill:te-duas-maos', S.melodicaHold, 'escaleta com tubo duas mãos', ['Nenhum dedo apoia o peso da escaleta', 'O tubo não está dobrado']],
  [3, 'te-um-cinco-li', 'Fundamental e quinta', 'Fazer um baixo que nunca erra', [
    ['Duas notas por acorde', 'Dó e Sol para o acorde de Dó. Fá e Dó para o de Fá. Sol e Ré para o de Sol.', 'C4 G3 F3 C4 G3 D4'],
    ['Forte, fraco', 'A fundamental cai na primeira batida. A quinta responde na terceira.', 'C4*600 z*600 G3*600 z*600 C4*600 z*600 G3*600'],
  ], 'drill:te-um-cinco', S.bassline, 'baixo fundamental e quinta teclado'],
  [4, 'te-nota-fica-li', 'A nota que fica', 'Trocar de acorde andando o mínimo', [
    ['Procure a nota em comum', 'Dó maior e Fá maior dividem o Dó. Deixe esse dedo onde está e mova só os outros.', 'C4+E4+G4*900 C4+F4+A4*900'],
    ['Para o Sol também', 'O Sol já está debaixo do dedo. As outras duas descem um degrau.', 'C4+E4+G4*900 B3+D4+G4*900'],
  ], 'drill:te-nota-fica', S.voices, 'condução de vozes teclado acordes iniciante', ['Um dedo ficou parado em cada troca']],
  [4, 'te-quebrado-li', 'Acorde quebrado', 'Acompanhar com uma nota de cada vez', [
    ['Grave, aguda, meio, aguda', 'As mesmas três notas, em fila. O acompanhamento anda e a melodia tem onde pisar.', 'C4*300 G4*300 E4*300 G4*300 C4*300 G4*300 E4*300 G4*300'],
    ['O ar não acompanha os dedos', 'Eles são rápidos, ele é um só. Sopre como em uma nota longa.'],
  ], 'drill:te-quebrado', S.alberti, 'baixo de alberti teclado iniciante'],
  [4, 'te-base', 'Quatro acordes na banda', 'Acompanhar uma volta inteira', [
    ['A volta', 'Dó, Sol, Lá menor e Fá. Use as formas mais próximas, com uma nota parada sempre que der.', 'C4+E4+G4*900 B3+D4+G4*900 A3+C4+E4*900 A3+C4+F4*900'],
    ['Ouça a banda', 'O baixo muda na primeira batida. Chegue com ele, nem antes nem depois.'],
  ], 'jam:e-quatro', S.axis, 'quatro acordes teclado acompanhamento'],
  [5, 'te-baixo-melodia-li', 'Baixo e melodia', 'Soar como dois instrumentos', [
    ['Uma tecla em cada mão', 'A esquerda segura o grave, a direita canta em cima. O sopro é o mesmo para as duas.', 'C4+E4*600 C4+G4*600 F3+A4*600 F3+C5*600'],
    ['A de cima fala mais alto?', 'O ar é igual para todas. Para a melodia aparecer, encurte o baixo.'],
  ], 'drill:te-baixo-melodia', S.melodicaHold, 'escaleta duas mãos baixo e melodia'],
  [5, 'te-dois-cinco-li', 'Dois, cinco, um', 'Tocar a cadência do jazz e da bossa', [
    ['Ré menor, Sol, Dó', 'Três acordes que caem um sobre o outro, como dominós.', 'D4+F4+C5*900 D4+F4+B4*900 C4+E4+C5*1200'],
    ['Um dedo resolve', 'De Ré menor para Sol com sétima, só o Dó se mexe: desce para o Si. Escute esse passo.', 'C5*600 B4*600'],
    ['O Sol escondido', 'Ré, Fá e Si são o Sol com sétima sem a nota Sol. Sozinhos, eles se chamam Si diminuto, e é esse o nome na fita. Com o baixo no Sol, você ouviria o acorde inteiro.', 'D4+F4+B4*1200'],
  ], 'drill:te-dois-cinco', S.twoFive, 'dois cinco um teclado cadência'],

  // Reggae e dub
  [2, 'te-contratempo-li', 'Entre as batidas', 'Tocar o acorde onde o pé não está', [
    ['O pé desce, a mão sobe', 'Bata o pé e diga "e" quando ele levanta. O acorde cai no "e".', 'z*300 A4+C5+E5*120 z*480 A4+C5+E5*120 z*480 A4+C5+E5*120 z*480 A4+C5+E5*120'],
    ['Curto', 'Pense "tchic". A língua abre e fecha o ar quase ao mesmo tempo.', 'z*300 G4+B4+D5*120 z*480 G4+B4+D5*120'],
  ], 'drill:te-contratempo', S.reggae, 'skank reggae teclado contratempo', ['O pé continuou batendo no tempo']],
  [3, 'te-skank', 'Lá menor e Sol', 'Segurar a base de um reggae', [
    ['Dois acordes bastam', 'Muito reggae vive de dois acordes vizinhos. A mão inteira desce um degrau e volta.', 'A4+C5+E5*900 G4+B4+D5*900'],
    ['Deixe o um vazio', 'Entre só no contratempo. Quem marca o chão é o baixo.', 'z*300 A4+C5+E5*120 z*480 A4+C5+E5*120 z*480 G4+B4+D5*120 z*480 G4+B4+D5*120'],
  ], 'jam:e-skank', S.reggaeChords, 'reggae dois acordes teclado base'],
  [3, 'te-baixo-li', 'A linha do baixo', 'Sentir quem manda no reggae', [
    ['Poucas notas, muito peso', 'A fundamental, ela de novo e a quinta. O baixo do reggae respeita o silêncio.', 'A3*450 z*150 A3*300 E4*900 z*600'],
    ['No grave da escaleta', 'As teclas da esquerda pedem mais ar e demoram a falar. Sopre um pouco antes.'],
  ], 'drill:te-baixo-reggae', S.reggae, 'linha de baixo reggae teclado iniciante'],
  [4, 'te-espaco-li', 'Tocar menos', 'Usar o silêncio como nota', [
    ['O dub tira', 'No dub, instrumentos somem e voltam, e o eco enche o buraco. Você faz isso parando de tocar.', 'A4*300 C5*300 E5*900 z*900 D5*300 C5*300 A4*900'],
    ['Imite o eco', 'Repita o fim da frase duas vezes, cada vez com menos ar.', 'E5*450 z*150 E5*400 z*200 E5*300'],
  ], 'drill:te-espaco', S.dub, 'dub escaleta melodia frases eco'],
  [5, 'te-dobrar-li', 'Tecla pela metade', 'Dobrar a altura da nota', [
    ['Solte devagar', 'Com a nota soando, deixe a tecla subir bem lentamente e sopre um pouco mais. Perto do fim do caminho, a altura cai.', 'A4*1600'],
    ['Primeiro a nota firme', 'O exercício mede a nota reta. Depois de cada uma, desça e volte uma vez, só para ouvir.'],
  ], 'drill:te-dobrar', S.melodicaTen, 'escaleta bend pitch tecla meio apertada', ['Ouvi a altura descer e voltar', 'Não forcei o ar']],
  [5, 'te-dub-livre', 'Sessão de dub', 'Improvisar com cinco notas e muito ar', [
    ['A voz de Augustus Pablo', 'Ele levou a escaleta, um instrumento de escola, para o centro do dub jamaicano.', 'A4*300 C5*300 D5*300 E5*1200'],
    ['Regra do compasso vazio', 'Toque um, cale um. Se der vontade de encher, espere mais um pouco.'],
  ], 'jam:e-dub', S.pablo, 'augustus pablo escaleta dub improviso'],

  // Valsa e choro
  [3, 'te-tum-tcha-li', 'Tum, tchá, tchá', 'Acompanhar uma valsa', [
    ['Uma grave, duas leves', 'A nota do acorde na primeira batida, o resto dele na segunda e na terceira.', 'C4*600 E4+G4*300 z*300 E4+G4*300 z*300 G3*600 B3+D4*300 z*300 B3+D4*300 z*300'],
    ['O peso é todo do um', 'Tum. Os dois tchás são meio sopro.'],
  ], 'drill:te-tum-tcha', S.waltz, 'acompanhamento de valsa teclado'],
  [3, 'te-teresinha', 'Teresinha de Jesus', 'Cantar uma valsa de roda', [
    ['Três quedas, três cavalheiros', 'A letra também conta de três em três. Cante uma vez antes de tocar.'],
    ['Duas pretas no caminho', 'Sol e Fá sustenidos passam depressa. Veja que dedo o app sugere e mantenha esse.', 'B4 A4 G#4 A4 G4 F#4 E4'],
  ], 'song:teresinha', S.waltz, 'teresinha de jesus escaleta'],
  [4, 'te-valsa-menor-li', 'Valsa em tom menor', 'Dar saudade ao tum-tchá-tchá', [
    ['Lá menor e Mi', 'O primeiro acorde é triste, o segundo quer voltar. O Sol sustenido é que faz a força.', 'A3*600 C4+E4*300 z*300 C4+E4*300 z*300 E4*600 G#4+B4*300 z*300 G#4+B4*300'],
    ['Demore um nada', 'Na volta para o Lá menor, atrase a primeira batida só um pouquinho. Só uma vez por frase.'],
  ], 'drill:te-valsa-menor', S.minor, 'valsa em lá menor teclado'],
  [2, 'te-sincope', 'A síncope brasileira', 'Sentir a nota que cai entre as batidas', [
    ['Curta, longa, curta', 'A mais longa fica no meio, fora da batida. É ela que balança o samba e o choro.', 'G4*150 G4*300 G4*150 E4*300 E4*300'],
    ['O pé é o chão', 'Mantenha o pé reto. Sem chão não há o que deslocar.'],
    ['Bata o Samba Lelê', 'Cante enquanto bate. A letra já traz o ritmo.'],
  ], 'tap:lele', S.syncopation, 'síncope brasileira ritmo explicação'],
  [4, 'te-baixaria-li', 'Baixaria', 'Ligar dois acordes pelo grave', [
    ['A conversa do violão', 'No choro, o violão de sete cordas não fica parado no acorde. Ele caminha até o próximo.', 'C4*300 B3*300 A3*300 G3*300 F3*900'],
    ['Chegue na hora', 'Conte as notas para trás. A última cai exatamente na primeira batida do acorde novo.', 'F3*300 G3*300 A3*300 B3*300 C4*900'],
  ], 'drill:te-baixaria', S.choroPt, 'baixaria choro violão sete cordas explicação'],
  [4, 'te-tres-tons-li', 'Três partes, três tons', 'Conhecer a forma do choro', [
    ['A primeira sempre volta', 'O choro tradicional tem três partes. Toca-se a segunda e a primeira volta, a terceira e a primeira volta.', 'C4 E4 G4 E4 C4*900'],
    ['Tons parentes', 'A segunda costuma ir para o menor vizinho. A terceira, para o tom do quarto grau.', 'A4 C5 E5 C5 A4*900 F4 A4 C5 A4 F4*900'],
    ['Mesma mão, outro lugar', 'Polegar, médio e mínimo não mudam. O braço leva a mão pronta.'],
  ], 'drill:te-tres-tons', S.choro, 'choro forma rondó três partes'],
  [4, 'te-lua', 'Lua Branca', 'Tocar uma melodia de Chiquinha Gonzaga', [
    ['Voz e violão', 'Imagine alguém cantando na janela. O ar cresce até a nota mais alta e volta.'],
    ['Pretas de passagem', 'As teclas pretas aparecem no meio da frase. Entre nelas sem mudar o sopro.'],
  ], 'song:lua', S.choroPt, 'lua branca chiquinha gonzaga escaleta'],

  // Sopro e dedos
  [1, 'te-leve-li', 'Tecla leve', 'Gastar menos força para tocar melhor', [
    ['Ela fala antes do fundo', 'A tecla desce uns sete milímetros, mas já soa perto da metade. Não é preciso afundar.', 'C4 D4 E4 F4 G4'],
    ['Dedos encostados', 'Deixe as pontas em contato com as teclas o tempo todo. Dedo que voa chega atrasado.'],
    ['Força não é volume', 'Bater na tecla não muda o som. Quem faz forte e fraco é o ar.'],
  ], 'drill:te-leve', S.melodica, 'escaleta toque leve dedos', ['Os dedos ficaram encostados nas teclas', 'O punho está solto']],
  [2, 'te-um-descansa-li', 'Um trabalha, o outro descansa', 'Separar a língua dos dedos', [
    ['Só a língua', 'Segure a tecla e faça quatro "ta". A mão não se mexe.', 'E4*300 E4*300 E4*300 E4*300'],
    ['Só os dedos', 'Agora sopre uma nota longa e toque quatro teclas. A língua não se mexe.', 'C4*300 D4*300 E4*300 F4*300'],
    ['Alterne', 'Quando a troca ficar natural, você manda em cada um separadamente.'],
  ], 'drill:te-um-descansa', S.melodica, 'escaleta coordenação língua e dedos'],
  [3, 'te-silabas-li', 'Ta, da, ga', 'Dar três começos à mesma tecla', [
    ['Três consoantes', '"Ta" é um estalo, "da" é macio, "ga" nasce no fundo da boca.', 'C4 C4 C4 D4 D4 D4'],
    ['Acento sem dedo', 'Para destacar uma nota, use "ta" nela e "da" nas vizinhas. A mão continua igual.', 'C4*300 E4*300 G4*300 C4*300 E4*300 G4*300'],
  ], 'drill:te-silabas', S.melodica, 'escaleta articulação sílabas ta da ga'],
  [3, 'te-cresce-li', 'Crescer e sumir', 'Desenhar o volume dentro de uma nota', [
    ['Suave, cheio, suave', 'Comece quase sem som, encha até a metade e esvazie. Uma nota, um ar.', 'E4*2600'],
    ['A afinação não vai junto', 'Se a altura cai no forte, o ar passou do ponto. Fique um pouco abaixo.'],
  ], 'drill:te-cresce', S.melodicaTen, 'escaleta notas longas crescendo diminuendo', ['O som começou e terminou sem susto']],
  [4, 'te-ua-li', 'Uá, uá', 'Usar a língua como surdina', [
    ['Feche a porta', 'Encoste a língua na entrada do bocal, sem tapar tudo. O som fica abafado, distante.', 'E4*900'],
    ['Abra', 'Afaste a língua e a nota se ilumina. Fechado e aberto, no ritmo: "uá, uá".', 'E4*450 G4*450 E4*450 D4*450 C4*900'],
  ], 'drill:te-ua', S.melodica, 'escaleta efeito wah língua'],
  [4, 'te-largo', 'Largo do Novo Mundo', 'Pintar uma melodia só com o ar', [
    ['Quase nenhuma tecla', 'A melodia é simples para os dedos. Sobra cabeça para cuidar do sopro.'],
    ['Um arco por frase', 'Cresça até a nota mais alta e volte. Cada frase, um desenho.'],
  ], 'song:largo', S.melodicaTen, 'largo novo mundo dvorak escaleta', ['Cada frase coube em um ar']],
  [5, 'te-nariz-li', 'Uma nota que não acaba', 'Respirar sem parar o som', [
    ['Bochechas de reserva', 'Sem a escaleta: encha as bochechas e solte o ar delas em um fio, enquanto puxa ar pelo nariz.'],
    ['Agora com o tubo', 'Toque uma nota fácil. Antes de o ar acabar, encha as bochechas e aperte-as enquanto respira.', 'G4*3500'],
    ['Leva semanas', 'No começo a nota falha na troca. Vale para todo mundo. Pare se ficar tonto.'],
  ], 'drill:te-nariz', S.circular, 'respiração circular escaleta passo a passo', ['Não fiquei tonto', 'Os ombros continuaram baixos']],

  // Ler clave de sol
  [0, 'te-pauta', 'Cinco linhas e uma clave', 'Ler as cinco primeiras notas', [
    ['O Dó tem um traço só dele', 'Ele mora logo abaixo da pauta, em uma linha curta. É o polegar da primeira posição.', 'C4*2400', '4/4 C'],
    ['Linha, espaço, linha', 'Ré pendurado, Mi na primeira linha, Fá no espaço, Sol na segunda linha.', 'C4*600 D4*600 E4*600 F4*600 G4*2400', '4/4 C'],
    ['A clave aponta o Sol', 'O caracol se enrola justamente na linha do Sol. Perdeu-se? Conte a partir dali.', 'G4*2400', '4/4 C'],
  ], 'read:C4 D4 E4 F4 G4', S.clef, 'clave de sol como ler pauta iniciante'],
  [1, 'te-linhas', 'As cinco linhas', 'Reconhecer Mi, Sol, Si, Ré e Fá', [
    ['Uma sim, uma não', 'De linha em linha, pula-se sempre uma tecla branca.', 'E4*600 G4*600 B4*600 D5*600 F5*2400', '4/4 C'],
    ['Três âncoras', 'Decore o Sol da segunda linha, o Si do meio e o Fá de cima. As outras ficam ao lado de uma delas.', 'G4*600 B4*600 F5*1200', '4/4 C'],
  ], 'read:E4 G4 B4 D5 F5', S.clef, 'linhas da pauta clave de sol memorizar'],
  [1, 'te-espacos', 'Os quatro espaços', 'Reconhecer Fá, Lá, Dó e Mi', [
    ['Os vãos entre as linhas', 'De baixo para cima: Fá, Lá, Dó, Mi. Uma tecla branca pulada entre cada.', 'F4*600 A4*600 C5*600 E5*600', '4/4 C'],
    ['Toque o que lê', 'Diga o nome, ache a tecla, ouça. Nesta ordem, até sair sem pensar.'],
  ], 'read:F4 A4 C5 E5', S.clef, 'espaços da pauta clave de sol memorizar'],
  [1, 'te-duracao', 'Quanto dura cada nota', 'Reconhecer semibreve, mínima, semínima e colcheia', [
    ['Cada uma vale metade', 'Bola vazia sem haste: quatro batidas. Com haste: duas. Cheia: uma. Com bandeirinha: meia.', 'G4*2400 G4*1200 G4*1200 G4*600 G4*600 G4*600 G4*600 G4*300 G4*300 G4*300 G4*300 G4*300 G4*300 G4*300 G4*300', '4/4 C'],
    ['Colcheias se abraçam', 'Duas ou mais trocam a bandeirinha por uma barra em comum.', 'C4*300 D4*300 E4*300 F4*300 G4*1200', '4/4 C'],
    ['Agora com as mãos', 'Bata Lightly Row: duas curtas e uma longa, várias vezes.', 'G4*600 E4*600 E4*1200 F4*600 D4*600 D4*1200', '4/4 C'],
  ], 'tap:lightly', S.value, 'semibreve mínima semínima colcheia explicação'],
  [2, 'te-compasso', 'A fração do começo', 'Saber quantas batidas cabem no compasso', [
    ['O número de cima conta', 'Quatro batidas por compasso, ou três. O de baixo diz qual nota vale uma batida: 4 é a semínima.', 'C4*600 D4*600 E4*600 C4*600 F4*1200 E4*1200', '4/4 C'],
    ['Em três', 'Agora cabem três. As barras verticais separam os grupos.', 'C4*600 E4*600 E4*600 D4*600 F4*600 F4*600 E4*1800', '3/4 C'],
    ['Bata em três', 'O Cravo e a Rosa começa antes da primeira barra. Ache a batida forte.'],
  ], 'tap:cravo', S.meter, 'fração de compasso 3/4 4/4 explicação'],
  [2, 'te-vista', 'À primeira vista', 'Tocar algo que você nunca leu', [
    ['Mais fácil do que você toca', 'Para ler de primeira, escolha música abaixo do seu nível. Aqui são quatro notas.'],
    ['Trinta segundos parado', 'Olhe a fração, a armadura e a nota mais aguda. Ponha a mão no lugar antes de soprar.', 'F4*300 F4*300 C4*300 C4*300 D4*300 D4*300 C4*300 C4*300', '2/4 C'],
    ['Olhos no papel', 'Olhar para as teclas a cada nota quebra a leitura. Na página de cada música dá para abrir a partitura inteira.'],
  ], 'song:trem', S.sight, 'leitura à primeira vista teclado iniciante'],
  [3, 'te-acidentes', 'Sustenidos e bemóis', 'Ligar o sinal à tecla preta', [
    ['Para a direita, para a esquerda', 'O sustenido leva à tecla logo acima. O bemol, à logo abaixo. A mesma preta pode ter os dois nomes.', 'F4*600 F#4*600 G4*600 F#4*600', '4/4 C'],
    ['Escrito na clave', 'Se o sinal está ao lado da clave, vale para a música inteira. Aqui, todo Fá é sustenido.', 'G4*600 F#4*600 E4*600 D4*600 G4*2400', '4/4 G'],
    ['Bemol na clave', 'Em Fá maior, todo Si é bemol.', 'F4*600 G4*600 A4*600 Bb4*600 A4*2400', '4/4 F'],
  ], 'read:F4 F#4 G4 A4 Bb4 B4 C5 C#5', S.signature, 'sustenido bemol armadura teclado'],
  [3, 'te-fora', 'Fora da pauta', 'Ler as notas das pontas da escaleta', [
    ['Embaixo', 'Depois do Dó, a escada continua descendo: Si pendurado no traço, Lá em dois traços.', 'C4*600 B3*600 A3*1200', '4/4 C'],
    ['Em cima', 'Sol pousa sobre a quinta linha, Lá ganha um traço, Si fica sobre ele e Dó pede dois.', 'G5*600 A5*600 B5*600 C6*600', '4/4 C'],
  ], 'read:A3 B3 C4 G5 A5 B5 C6', S.ledger, 'linhas suplementares clave de sol teclado'],
])

export const KEYS_THEMES: Theme[] = [
  {
    id: 'clave', instrument: 'escaleta', name: 'Ler clave de sol', level: 0, art: 'leitura',
    text: 'Da primeira linha às notas fora da pauta, sempre com a tecla ao lado.',
    lessons: ['te-pauta', 'te-linhas', 'te-espacos', 'te-duracao', 'te-compasso', 'te-vista', 'te-acidentes', 'te-fora'],
    able: ['Dizer o nome de cada nota da escaleta na pauta', 'Contar durações e compassos', 'Ligar sustenido e bemol à tecla preta', 'Tocar uma cantiga à primeira vista'],
    songs: ['trem', 'lightly', 'cravo'],
  },
  {
    id: 'sopro', instrument: 'escaleta', name: 'Sopro e dedos', level: 1, art: 'sombrinha-monet',
    text: 'O que nenhum piano faz: a nota que cresce, some, ondula e fala.',
    lessons: ['te-leve-li', 'te-um-descansa-li', 'te-silabas-li', 'te-cresce-li', 'e-eco-li', 'te-ua-li', 'te-largo', 'te-nariz-li'],
    able: ['Mover a língua sem mexer os dedos', 'Crescer e sumir em uma nota só', 'Fazer uma surdina com a boca', 'Desenhar uma frase com o ar'],
    songs: ['largo', 'skye', 'swing'],
  },
  {
    id: 'reggae', instrument: 'escaleta', name: 'Reggae e dub', level: 2, art: 'genesis-marc',
    text: 'Contratempo, baixo pesado e melodias com muito espaço, na escola de Augustus Pablo.',
    lessons: ['te-contratempo-li', 'te-skank', 'te-baixo-li', 'e-ondas-li', 'te-espaco-li', 'e-dub', 'te-dobrar-li', 'te-dub-livre'],
    able: ['Segurar a base no contratempo', 'Fazer uma nota ondular com o ar', 'Construir frases com silêncio', 'Improvisar sobre uma base de dub'],
    songs: ['wayfaring', 'sailor', 'james'],
  },
  {
    id: 'valsa', instrument: 'escaleta', name: 'Valsa e choro', level: 2, art: 'ensaio-degas',
    text: 'A escaleta como sanfona: tum-tchá-tchá, síncope e baixaria.',
    lessons: ['te-sincope', 'e-valsa', 'te-tum-tcha-li', 'te-teresinha', 'te-valsa-menor-li', 'te-baixaria-li', 'te-tres-tons-li', 'te-lua'],
    able: ['Acompanhar uma valsa inteira', 'Tocar síncopes com o pé firme', 'Ligar acordes com o baixo', 'Reconhecer as três partes de um choro'],
    songs: ['teresinha', 'lua', 'ninar'],
  },
  {
    id: 'acordes', instrument: 'escaleta', name: 'Acordes e mão esquerda', level: 3, art: 'mondrian',
    text: 'Baixo, acorde e melodia ao mesmo tempo, com a escaleta deitada na mesa.',
    lessons: ['te-mesa', 'te-um-cinco-li', 'e-inversoes-li', 'te-nota-fica-li', 'te-quebrado-li', 'te-base', 'te-baixo-melodia-li', 'te-dois-cinco-li'],
    able: ['Tocar com as duas mãos', 'Trocar de acorde quase sem se mexer', 'Acompanhar uma canção de quatro acordes', 'Usar a cadência do jazz e da bossa'],
    songs: ['amazing', 'gifts', 'danny'],
  },
]
