import { SOURCE } from './fontes.ts'
import { drills, lessons } from './make.ts'

const WORLD = { name: 'Melodica World, primeiros passos', url: 'https://melodicaworld.com/?p=7506' }
const YAMAHA = { name: 'Yamaha, como tocar pianica', url: 'https://www.yamaha.com/en/musical_instrument_guide/pianica/play/index.html' }
const wiki = (name: string, page: string) => ({ name: `Wikipédia em inglês, ${name}`, url: `https://en.wikipedia.org/wiki/${page}` })
const INVERSION = wiki('inversão de acordes', 'Inversion_(music)')
const SEVENTH = wiki('acorde de sétima', 'Dominant_seventh_chord')
const AXIS = wiki('os quatro acordes', 'I–V–vi–IV_progression')
const PABLO = wiki('Augustus Pablo', 'Augustus_Pablo')
const TONGUING = wiki('golpe de língua', 'Tonguing')

export const MORE_KEYS_DRILLS = drills([
  ['e-tres-notas-dr', 'e-cinco', 'Dó, Ré, Mi', 'Polegar, indicador e médio. O punho fica parado.', 'C4@1 D4@2 E4@3 D4@2 C4@1 E4@3 D4@2 C4@1'],
  ['e-fracos', 'e-cinco', 'Os dedos fracos', 'O anelar e o mínimo precisam de mais treino que os outros.', 'E4@3 F4@4 G4@5 F4@4 E4@3 G4@5 F4@4 G4@5 E4@3'],
  ['e-ligado', 'e-sopro', 'Ligar com os dedos', 'O ar não para. A tecla nova desce quando a outra sobe.', 'C4@1*600 D4@2*600 E4@3*600 F4@4*600 G4@5*1200 F4@4*600 E4@3*600 D4@2*600 C4@1*1200'],
  ['e-curtas', 'e-articulacao', 'Curtas e leves', 'Pense "tat": a língua abre e fecha.', 'C4@1 E4@3 G4@5 E4@3 C4@1 D4@2 F4@4 D4@2 C4@1'],
  ['e-dupla', 'e-articulacao', 'Ta-ka', 'Para notas rápidas, alterne a ponta e o fundo da língua.', 'C4@1 C4@1 C4@1 C4@1 D4@2 D4@2 E4@3 E4@3 F4@4 F4@4 G4@5'],
  ['e-so-polegar', 'e-polegar', 'Só a passagem', 'O polegar viaja por baixo enquanto o médio toca.', 'D4@2 E4@3 F4@1 E4@3 D4@2 E4@3 F4@1 G4@2 F4@1 E4@3'],
  ['e-por-cima', 'e-polegar', 'O médio por cima', 'Descendo, o terceiro dedo passa por cima do polegar.', 'A4@3 G4@2 F4@1 E4@3 D4@2 C4@1 G4@2 F4@1 E4@3'],
  ['e-tercas', 'e-polegar', 'Escala em terças', 'Uma tecla sim, uma não.', 'C4@1 E4@3 D4@2 F4@4 E4@3 G4@5 F4@4 D4@2 E4@3 C4@1'],
  ['e-re-maior', 'e-pretas', 'Escala de Ré', 'Duas pretas: Fá sustenido e Dó sustenido.', 'D4@1 E4@2 F#4@3 G4@1 A4@2 B4@3 C#5@4 D5@5 C#5@4 B4@3 A4@2 G4@1 F#4@3 E4@2 D4@1'],
  ['e-la-menor', 'e-pretas', 'Lá menor com Sol sustenido', 'O Sol sustenido puxa de volta para o Lá.', 'A4@1 B4@2 C5@3 D5@1 E5@2 F5@3 G#5@4 A5@5 G#5@4 F5@3 E5@2 D5@1 C5@3 B4@2 A4@1'],
  ['e-cromatica', 'e-pretas', 'De meio em meio tom', 'O médio cuida das pretas, e o polegar, das brancas.', 'C4@1 C#4@3 D4@1 D#4@3 E4@1 F4@2 F#4@3 G4@1 G#4@3 A4@1 A#4@3 B4@1 C5@2'],
  ['e-sextas', 'e-saltos', 'Saltos de sexta', 'A mão abre e volta ao tamanho normal.', 'C4@1 A4@5 G4@4 E4@2 D4@1 B4@5 A4@4 F4@2 E4@1 C5@5'],
  ['e-dois-lugares', 'e-saltos', 'Duas posições', 'Olhe para o lugar novo antes de levantar a mão.', 'C4@1 E4@3 G4@5 C5@1 E5@3 G5@5 E5@3 C5@1 G4@5 E4@3 C4@1'],
  ['e-ondas', 'e-dinamica', 'Ondas no ar', 'Balance o ar com a barriga, sem mexer na tecla.', 'E4@3*3000 G4@5*3000 C5@5*3500'],
  ['e-eco', 'e-dinamica', 'Forte e eco', 'A mesma frase duas vezes: a segunda, de longe.', 'C4@1 E4@3 G4@5*900 C4@1 E4@3 G4@5*900 F4@4 D4@2 E4@3*1200'],
  ['e-inversoes', 'e-acordes', 'O mesmo acorde, três formas', 'As notas são as mesmas. Muda a que fica embaixo.', 'C4@1+E4@3+G4@5 E4@1+G4@2+C5@5 G4@1+C5@3+E5@5 E4@1+G4@2+C5@5 C4@1+E4@3+G4@5'],
  ['e-quatro-acordes', 'e-acordes', 'Quatro acordes de muita música', 'Dó, Sol, Lá menor e Fá, um depois do outro.', 'C4@1+E4@3+G4@5 B3@1+D4@2+G4@5 A3@1+C4@3+E4@5 A3@1+C4@2+F4@5 C4@1+E4@3+G4@5'],
  ['e-setima', 'e-acordes', 'Acorde com sétima', 'A nota a mais cria a vontade de voltar ao Dó.', 'G4@1+B4@3+F5@5 C4@1+E4@3+G4@5 G4@1+B4@3+F5@5 C4@1+E4@3+G4@5'],
  ['e-menor-dub', 'e-improviso', 'Cinco notas em Lá menor', 'O som do dub jamaicano nasceu destas frases curtas.', 'A4@1 C5@2 D5@3 E5@4 G5@5 E5@4 D5@3 C5@2 A4@1'],
  ['e-terca-melodia', 'e-improviso', 'Melodia em duas vozes', 'A voz de cima manda. A de baixo acompanha uma terça abaixo.', 'C4@1+E4@3 D4@2+F4@4 E4@3+G4@5 F4@1+A4@3 E4@1+G4@3 D4@1+F4@3 C4@1+E4@3'],
  ['e-bordao', 'e-acordes', 'Melodia sobre bordão', 'O polegar segura o Dó. Os outros dedos cantam.', 'C4@1+E4@3 C4@1+F4@4 C4@1+G4@5 C4@1+F4@4 C4@1+E4@3 C4@1+D4@2 C4@1+E4@3'],
  ['e-sequencia', 'e-polegar', 'Uma ideia, vários degraus', 'Três notas que sobem, começando sempre uma tecla adiante.', 'C4@1 D4@2 E4@3 D4@1 E4@2 F4@3 E4@1 F4@2 G4@3 F4@1 G4@2 A4@3 G4@1 A4@2 B4@3 C5@4*900'],
  ['e-contrario', 'e-improviso', 'Abrir e fechar', 'Uma voz sobe, a outra desce. A mão abre como um leque.', 'F4@2+G4@3 E4@1+A4@4 D4@1+B4@5 E4@1+A4@4 F4@2+G4@3 E4@1+A4@4 F4@2+G4@3'],
  ['e-trinado', 'e-articulacao', 'Trinado', 'Dedos 2 e 3, com a mão imóvel. O ar é um só.', 'D5@3 C5@2 D5@3 C5@2 D5@3 C5@2 B4@1 C5@2*900 A4@3 G4@2 A4@3 G4@2 F4@1 G4@2*900'],
])

export const MORE_KEYS = lessons('escaleta', [
  [0, 'e-cuidar', 'Cuidar da escaleta', 'Evitar umidade e tecla presa', [
    ['Bocal lavável', 'O bocal e o tubo saem: lave com água e deixe secar. O corpo da escaleta nunca vai à água.'],
    ['Esvazie sempre', 'Aperte o botão de saída, sopre sem tocar tecla nenhuma e limpe as gotas com um pano.'],
  ], 'read', YAMAHA, 'como limpar escaleta pianica', ['A água saiu antes de guardar']],
  [0, 'e-pulso', 'Achar o pulso', 'Sentir a batida antes de tocar', [
    ['O pé marca', 'Bata o pé em um passo tranquilo e mantenha até o fim.'],
    ['Bata a melodia', 'Agora bata na tela uma vez para cada nota de Mary Had a Little Lamb.'],
  ], 'tap:mary', YAMAHA, 'como sentir o pulso da música iniciante'],
  [1, 'e-do-re-mi', 'Dó, Ré, Mi', 'Tocar três notas sem olhar', [
    ['A mão redonda', 'Imagine uma bola pequena embaixo da palma. Só as pontas dos dedos tocam as teclas.', 'C4@1 D4@2 E4@3'],
    ['Ar primeiro ou tecla primeiro?', 'Tecla embaixo, depois o ar. Com o tempo, os dois ficam juntos.'],
  ], 'drill:e-tres-notas-dr', WORLD, 'escaleta dó ré mi iniciante', ['O punho está solto']],
  [1, 'e-mary', 'A primeira música inteira', 'Ir do começo ao fim sem parar', [
    ['Cabe em uma mão', 'Deixe um dedo sobre cada tecla e quase não será preciso mudar de lugar.'],
    ['Errou, siga', 'Chegar ao fim ensina mais do que recomeçar. Conserte na segunda vez.'],
  ], 'song:mary', YAMAHA, 'mary had a little lamb escaleta'],
  [1, 'e-dedos-fracos', 'Anelar e mínimo', 'Dar força aos dedos esquecidos', [
    ['Eles andam juntos', 'O anelar divide movimento com os vizinhos, então demora mais a obedecer. É normal.', 'F4@4 G4@5'],
    ['Pare se doer', 'Cansaço leve tudo bem. Dor é sinal para descansar a mão.'],
  ], 'drill:e-fracos', WORLD, 'exercício anelar e mínimo teclado iniciante'],
  [1, 'e-ligar', 'Ligar com os dedos', 'Fazer a melodia cantar', [
    ['O ar não para', 'Sopre como em uma nota longa só, enquanto os dedos trocam.', 'C4@1 D4@2 E4@3 F4@4 G4@5'],
    ['Sem sobra', 'Se duas notas soam juntas na troca, a primeira tecla demorou para subir.'],
  ], 'drill:e-ligado', WORLD, 'escaleta legato dedos iniciante'],
  [1, 'e-saints', 'When the Saints', 'Entrar depois da batida um', [
    ['Conte e entre', 'A frase começa no dois. Conte "um" em silêncio e toque.'],
    ['Quatro notas que sobem', 'Dó, Mi, Fá e a nota longa, Sol. Ela aparece três vezes.', 'C4@1 E4@3 F4@4 G4@5'],
  ], 'song:saints', YAMAHA, 'when the saints escaleta iniciante'],
  [1, 'e-destacar', 'Notas curtas', 'Dar balanço a uma frase', [
    ['A língua corta', 'Pense "tat". A tecla pode ficar embaixo: quem encurta a nota é o ar.', 'C4@1 E4@3 G4@5'],
    ['Compare', 'Toque a mesma frase longa e curta. A música muda de humor.'],
  ], 'drill:e-curtas', TONGUING, 'escaleta staccato língua'],
  [2, 'e-so-passagem', 'A passagem do polegar', 'Treinar só o pedaço difícil', [
    ['Por baixo da mão', 'Enquanto o médio toca o Mi, o polegar já vai para o Fá.', 'E4@3 F4@1'],
    ['O cotovelo ajuda', 'Leve o braço junto, um pouco para a direita. O punho não torce.'],
  ], 'drill:e-so-polegar', WORLD, 'passagem de polegar teclado exercício'],
  [2, 'e-descida', 'Descer a escala', 'Passar o médio por cima', [
    ['O caminho de volta', 'Descendo, o polegar toca o Fá e o médio passa por cima dele para o Mi.', 'G4@2 F4@1 E4@3'],
    ['Sem acento', 'Escute se a nota da passagem não sai mais forte que as outras.'],
  ], 'drill:e-por-cima', WORLD, 'escala dó maior mão direita descendo dedilhado'],
  [2, 'e-ode', 'Ode à Alegria', 'Usar o dedilhado sugerido', [
    ['O número é o dedo', 'O app sugere um dedo para cada nota: 1 é o polegar, 5 é o mínimo. Siga na primeira vez.'],
    ['Anda de um em um', 'Quase toda nota é vizinha da anterior, então a mão quase não sai do lugar.'],
  ], 'song:ode', YAMAHA, 'ode à alegria escaleta'],
  [2, 'e-tercas-li', 'A escala em terças', 'Treinar saltos pequenos', [
    ['Uma sim, uma não', 'Os dedos que não tocam ficam perto das teclas, prontos.', 'C4@1 E4@3 D4@2 F4@4'],
    ['Diga os nomes', 'Fale a nota antes de tocar. Isso ensina o teclado mais rápido.'],
  ], 'drill:e-tercas', WORLD, 'escala em terças teclado iniciante'],
  [3, 'e-ciranda', 'Ciranda, Cirandinha', 'Tocar uma cantiga de roda', [
    ['Cante antes', 'Você já sabe esta de cor. Cante uma vez e procure as mesmas notas.'],
    ['Salto grande', 'Há um salto quase de oitava no meio. Olhe para a tecla antes de sair da nota anterior.'],
  ], 'song:ciranda', YAMAHA, 'ciranda cirandinha escaleta'],
  [2, 'e-valsa', 'O compasso de três', 'Sentir a valsa', [
    ['Um, dois, três', 'A batida forte vem de três em três. Balance o corpo no um.'],
    ['Entrada antes do um', 'Em Amazing Grace, a primeira nota vem no três e empurra para a próxima.'],
  ], 'tap:amazing', YAMAHA, 'compasso ternário valsa como contar'],
  [2, 'e-susanna', 'Oh! Susanna', 'Manter um andamento alegre', [
    ['Duas notas de impulso', 'A música começa antes da batida forte, com duas notas curtas.'],
    ['Leve no ar', 'Rápido não quer dizer forte. Economize ar para a frase inteira.'],
  ], 'song:susanna', YAMAHA, 'oh susanna escaleta'],
  [3, 'e-re-li', 'A escala de Ré', 'Usar duas teclas pretas', [
    ['Fá e Dó sustenidos', 'O médio toca o Fá sustenido e o anelar, o Dó sustenido.', 'D4@1 E4@2 F#4@3 G4@1'],
    ['Mão mais para dentro', 'Aproxime a mão das pretas, para os dedos não precisarem esticar.'],
  ], 'drill:e-re-maior', WORLD, 'escala de ré maior mão direita dedilhado'],
  [3, 'e-menor-li', 'Lá menor', 'Ouvir a nota que puxa de volta', [
    ['As mesmas brancas', 'Lá menor usa quase as notas de Dó maior, começando no Lá.', 'A4@1 B4@2 C5@3'],
    ['O Sol sustenido', 'Ele cria tensão e pede o Lá. É o som de muita música triste.', 'G#5@4 A5@5'],
  ], 'drill:e-la-menor', WORLD, 'escala lá menor harmônica mão direita'],
  [3, 'e-sextas-li', 'Saltos maiores', 'Abrir a mão sem perder o lugar', [
    ['Abra antes', 'A mão se prepara durante a nota anterior, e não depois.', 'C4@1 A4@5'],
    ['Volte ao normal', 'Logo depois do salto, feche a mão. Aberta o tempo todo, ela cansa.'],
  ], 'drill:e-sextas', WORLD, 'saltos de sexta teclado exercício'],
  [3, 'e-posicoes', 'Mudar de posição', 'Levar a mão inteira para outro lugar', [
    ['Olhe primeiro', 'Os olhos chegam antes da mão. Ache o Dó de cima e só então vá.', 'G4@5 C5@1'],
    ['Use o ar para esconder', 'Entre as duas posições, uma respiração curta parece parte da frase.'],
  ], 'drill:e-dois-lugares', WORLD, 'mudança de posição teclado mão direita'],
  [3, 'e-cromatica-li', 'De meio em meio tom', 'Conhecer todas as teclas', [
    ['Doze notas', 'Entre um Dó e o próximo há doze meios tons: sete brancas e cinco pretas.', 'C4@1 C#4@3 D4@1'],
    ['Médio nas pretas', 'O médio toca quase todas as pretas. Só no Mi e Fá, e no Si e Dó, há duas brancas seguidas.'],
  ], 'drill:e-cromatica', WORLD, 'escala cromática dedilhado mão direita'],
  [3, 'e-scarborough', 'Scarborough Fair', 'Tocar com clima', [
    ['Som de acordeom', 'Notas ligadas e ar constante aproximam a escaleta de um acordeom antigo.'],
    ['Só brancas, outro clima', 'Nenhuma tecla preta, mas a melodia pousa no Ré. É isso que a deixa melancólica.', 'D4@1 A4@5 E4@2 D4@1'],
  ], 'song:scarborough', WORLD, 'scarborough fair escaleta'],
  [4, 'e-ondas-li', 'Vibrato de ar', 'Fazer uma nota longa ondular', [
    ['A barriga balança', 'Pense "ha ha ha" sem voz, sem parar o som.', 'E4@3'],
    ['Lento primeiro', 'Conte três ondas por batida. Depois solte.'],
  ], 'drill:e-ondas', WORLD, 'escaleta vibrato respiração'],
  [4, 'e-eco-li', 'Forte e eco', 'Contar uma história com o volume', [
    ['A segunda vez, de longe', 'Repita a frase com metade do ar, mas com a mesma clareza na língua.', 'C4@1 E4@3 G4@5'],
    ['Cresça antes do ponto alto', 'O volume sobe com a melodia e descansa com ela.'],
  ], 'drill:e-eco', WORLD, 'escaleta dinâmica forte piano'],
  [4, 'e-inversoes-li', 'O mesmo acorde, três formas', 'Trocar de acorde sem saltar', [
    ['Mude a de baixo', 'Dó, Mi e Sol continuam ali. Só muda qual delas é a mais grave.', 'C4@1+E4@3+G4@5 E4@1+G4@2+C5@5'],
    ['Escolha a mais perto', 'Para o próximo acorde, use a forma em que os dedos andam menos.'],
  ], 'drill:e-inversoes', INVERSION, 'inversões de acordes teclado iniciante'],
  [4, 'e-quatro-li', 'Quatro acordes', 'Acompanhar muita música popular', [
    ['Dó, Sol, Lá menor, Fá', 'Essa sequência aparece em centenas de canções. Toque um acorde por compasso.', 'C4@1+E4@3+G4@5 B3@1+D4@2+G4@5'],
    ['Um sopro para cada', 'Troque os dedos no silêncio entre um sopro e outro.'],
  ], 'drill:e-quatro-acordes', AXIS, 'quatro acordes dó sol lá menor fá teclado'],
  [4, 'e-amazing', 'Amazing Grace', 'Cantar com notas longas', [
    ['Guarde ar para o fim', 'As frases são longas. Respire onde você respiraria cantando.'],
    ['Volume com intenção', 'Cresça até o ponto mais alto da frase e volte.'],
  ], 'song:amazing', YAMAHA, 'amazing grace escaleta'],
  [4, 'e-lingua-dupla', 'Língua dupla', 'Tocar notas repetidas rápidas', [
    ['Ta-ka', 'O "ta" usa a ponta da língua e o "ka", o fundo. Alternando, dobra a velocidade.', 'C4@1 C4@1 C4@1 C4@1'],
    ['Iguale os dois', 'O "ka" nasce mais fraco. Treine só ele por alguns segundos.'],
  ], 'drill:e-dupla', TONGUING, 'língua dupla ta ka instrumento de sopro'],
  [5, 'e-setima-li', 'Acorde com sétima', 'Criar tensão e resolver', [
    ['Uma nota a mais', 'Sol com sétima leva Sol, Si e Fá. O Fá e o Si brigam e pedem o Dó.', 'G4@1+B4@3+F5@5 C4@1+E4@3+G4@5'],
    ['Segure antes de soltar', 'Quanto mais você espera na tensão, melhor o descanso.'],
  ], 'drill:e-setima', SEVENTH, 'acorde de sétima dominante teclado resolução'],
  [5, 'e-dub', 'Cinco notas de dub', 'Tocar frases curtas em tom menor', [
    ['A escaleta do reggae', 'Augustus Pablo fez da escaleta uma voz do dub nos anos 70, com poucas notas e muito espaço.', 'A4@1 C5@2 D5@3 E5@4'],
    ['Deixe ecoar', 'Toque uma frase e espere o tempo dela de novo antes da próxima.'],
  ], 'drill:e-menor-dub', PABLO, 'escaleta dub reggae frases iniciante'],
  [5, 'e-duas-vozes-melodia', 'Melodia em terças', 'Fazer uma segunda voz para a sua melodia', [
    ['Uma tecla sobrando', 'Entre as duas vozes fica uma tecla branca. As duas andam para o mesmo lado.', 'C4@1+E4@3 D4@2+F4@4'],
    ['A de cima canta', 'O ouvido segue a voz aguda. Se ela sumir, confira o quinto dedo.'],
  ], 'drill:e-terca-melodia', WORLD, 'melodia em terças teclado mão direita'],
  [5, 'e-wayfaring', 'Wayfaring Stranger', 'Montar a sua versão', [
    ['Primeiro simples', 'Toque só a melodia, com ar constante e notas ligadas.'],
    ['Depois sua', 'Na repetição, ponha uma terça em uma nota longa ou um vibrato no fim. Grave e compare.'],
  ], 'song:wayfaring', WORLD, 'wayfaring stranger escaleta'],
  [0, 'e-ar-solto', 'Ar solto', 'Relaxar antes da primeira nota', [
    ['Três lugares para conferir', 'Queixo, ombros e mãos. Se um deles está duro, o som sai duro.'],
    ['Bocal perto da boca', 'Deixe os lábios em volta do bocal, sem morder. Quanto mais solto, mais controle do ar.'],
  ], 'breath', SOURCE.melodicaTen, 'escaleta respiração relaxar iniciante', ['O queixo está solto', 'Os ombros estão baixos']],
  [1, 'e-lightly', 'Lightly Row', 'Tocar uma música inteira sem mover a mão', [
    ['Cinco dedos, cinco teclas', 'De Dó a Sol, cada dedo cuida de uma tecla. A mão pousa e fica.', 'G4@5 E4@3 E4@3 F4@4 D4@2 D4@2'],
    ['Pares que se repetem', 'Uma nota sozinha e duas iguais. Separe as iguais com a língua, não com o dedo.'],
  ], 'song:lightly', SOURCE.melodica, 'lightly row escaleta cinco dedos', ['A mão não saiu do lugar']],
  [2, 'e-cravo', 'O Cravo e a Rosa', 'Tocar uma cantiga em compasso de três', [
    ['Balance no um', 'Cante e balance o corpo na primeira batida de cada três. Depois toque nesse balanço.'],
    ['Respire no fim do verso', 'Levante a mão e respire no mesmo gesto. A frase seguinte começa descansada.'],
  ], 'song:cravo', SOURCE.waltz, 'o cravo brigou com a rosa escaleta'],
  [4, 'e-bordao-li', 'Melodia sobre bordão', 'Segurar uma nota e cantar com as outras', [
    ['A gaita de foles sabia', 'Uma nota que não para, embaixo de tudo, dá chão à melodia. Costuma ser a primeira ou a quinta do tom.', 'C4@1+E4@3 C4@1+F4@4 C4@1+G4@5'],
    ['O polegar é um prego', 'Ele desce e fica. Os outros quatro dedos trabalham soltos.'],
  ], 'drill:e-bordao', SOURCE.drone, 'bordão teclado mão direita melodia', ['O polegar não levantou']],
  [4, 'e-sequencia-li', 'Uma ideia, vários degraus', 'Levar um desenho pelo teclado', [
    ['Repita um degrau acima', 'Três teclas em escada. Depois as mesmas três começando na tecla vizinha.', 'C4@1*300 D4@2*300 E4@3*600 D4@1*300 E4@2*300 F4@3*600'],
    ['Sempre os mesmos dedos', 'Polegar, indicador e médio em todas. Quem anda é o braço.'],
  ], 'drill:e-sequencia', SOURCE.sequence, 'sequência melódica teclado exercício'],
  [5, 'e-contrario-li', 'Abrir e fechar', 'Fazer duas vozes andarem para lados opostos', [
    ['Como um leque', 'Fá e Sol, lado a lado. A de baixo desce, a de cima sobe.', 'F4@2+G4@3*700 E4@1+A4@4*700 D4@1+B4@5*900'],
    ['Por que soa rico', 'Quando as vozes vão juntas, viram uma só. Em sentidos contrários, o ouvido segue as duas.'],
  ], 'drill:e-contrario', SOURCE.motion, 'movimento contrário duas vozes teclado'],
  [5, 'e-trinado-li', 'Trinado', 'Enfeitar o fim da frase', [
    ['Duas teclas vizinhas', 'Alterne depressa a nota de cima e a escrita. Comece devagar e deixe acelerar.', 'D5@3*250 C5@2*250 D5@3*200 C5@2*200 D5@3*150 C5@2*150 D5@3*150 C5@2*150 B4@1*200 C5@2*900'],
    ['Saída elegante', 'Antes de pousar, passe uma vez pela tecla de baixo. Fecha a frase sem susto.'],
  ], 'drill:e-trinado', SOURCE.trill, 'trinado teclado dedos 2 e 3'],
  [5, 'e-cisnes', 'O Lago dos Cisnes', 'Sustentar um drama com o ar', [
    ['Cresça na subida', 'A melodia sobe em escada e cai. Deixe o ar contar isso: cheio no alto, quase nada embaixo.'],
    ['Escolha o enfeite', 'Um vibrato na nota longa ou um trinado no fim da frase. Os dois juntos brigam.'],
  ], 'song:cisnes', SOURCE.melodicaTen, 'lago dos cisnes escaleta'],
])
