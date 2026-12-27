import { drills, lessons } from './make.ts'

const YAMAHA = { name: 'Yamaha, como tocar flauta doce', url: 'https://www.yamaha.com/en/musical_instrument_guide/recorder/play/index.html' }
const CHART = { name: 'Yamaha, tabela germânica', url: 'https://www.yamaha.com/en/musical_instrument_guide/common/images/recorder/fingering_german.pdf' }
const THOMANN = { name: 'Thomann, técnica da flauta doce', url: 'https://www.thomann.co.uk/onlineexpert_page_recorders_technique.html' }
const wiki = (name: string, page: string) => ({ name: `Wikipédia em inglês, ${name}`, url: `https://en.wikipedia.org/wiki/${page}` })
const MORDENT = wiki('mordente', 'Mordent')
const APPOGGIATURA = wiki('apogiatura', 'Appoggiatura')
const TONGUING = wiki('golpe de língua', 'Tonguing')

export const MORE_FLUTE_DRILLS = drills([
  ['f-si-so', 'f-sopro', 'Um Si calmo', 'Sopre leve o bastante para não apagar uma vela.', 'B5*1200 B5*1200 B5*1600 B5*2000'],
  ['f-si-la', 'f-esquerda', 'Si e Lá', 'Um dedo desce, um dedo sobe. O resto não se mexe.', 'B5 A5 B5 A5 B5 B5 A5 A5 B5 A5'],
  ['f-ligado', 'f-esquerda', 'Ligar duas notas', 'A língua toca só a primeira do par.', 'B5*600 A5*600 A5*600 G5*600 G5*600 A5*600 A5*600 B5*600 G5*1200'],
  ['f-quatro-notas', 'f-esquerda', 'Sol, Lá, Si, Dó', 'No Dó, o dedo do meio fica e o indicador sai.', 'G5 A5 B5 C6 B5 A5 G5 B5 C6 A5 G5'],
  ['f-curtas', 'f-articulacao', 'Notas curtas', 'Pense "dut": a língua fecha o ar de novo.', 'G5 G5 A5 A5 B5 B5 C6 C6 B5 A5 G5'],
  ['f-dudu', 'f-articulacao', 'Dois a dois', 'Alterne "du" e "ru" para as notas rápidas fluírem.', 'G5 A5 B5 C6 D6 C6 B5 A5 G5 A5 B5 A5 G5'],
  ['f-ponte', 'f-direita', 'A ponte entre as mãos', 'Do Sol para o Fá, só a mão direita trabalha.', 'A5 G5 F5 G5 A5 F5 G5 F5 A5 G5 F5'],
  ['f-desce-tudo', 'f-direita', 'Descer até o Dó', 'Acrescente um dedo de cada vez, sem levantar os de cima.', 'G5 F5 E5 D5 C5*900 D5 E5 F5 G5'],
  ['f-arpejo-do', 'f-escala', 'Dó, Mi, Sol, Dó', 'Três dedos se mexem ao mesmo tempo. Vá devagar.', 'C5 E5 G5 C6 G5 E5 C5 E5 G5 C6*900'],
  ['f-tercas', 'f-escala', 'Escala em terças', 'Uma nota sim, uma não.', 'G5 B5 A5 C6 B5 D6 C6 A5 B5 G5 A5 F5 G5'],
  ['f-sol-maior', 'f-alteracoes', 'Escala de Sol', 'O Fá sustenido leva de volta ao Sol.', 'G5 A5 B5 C6 D6 E6 F#6 G6 F#6 E6 D6 C6 B5 A5 G5'],
  ['f-re-maior', 'f-alteracoes', 'De Ré a Lá, com Fá sustenido', 'Use a digitação germânica do Fá sustenido.', 'D5 E5 F#5 G5 A5 G5 F#5 E5 D5'],
  ['f-fa-maior', 'f-alteracoes', 'Escala de Fá', 'O Si bemol substitui o Si.', 'F5 G5 A5 Bb5 C6 D6 C6 Bb5 A5 G5 F5'],
  ['f-sol-sus', 'f-alteracoes', 'Sol sustenido', 'Um dedo cruzado e meio furo no 6.', 'A5 G#5 A5 B5 A5 G#5 A5 E5 G#5 A5'],
  ['f-do-sus', 'f-alteracoes', 'Dó sustenido agudo', 'O polegar abre e dois dedos ficam.', 'D6 C#6 D6 B5 C#6 D6 C#6 B5 A5'],
  ['f-oitavas', 'f-agudo', 'A mesma nota, uma oitava acima', 'A mão quase não muda. O polegar abre a fresta.', 'E5 E6 G5 G6 E5 E6 A5 A6 G5 G6'],
  ['f-mi-fa-sol', 'f-agudo', 'Mi, Fá e Sol agudos', 'A fresta do polegar fica do mesmo tamanho.', 'E6 F6 G6 F6 E6 G6 F6 E6 D6'],
  ['f-topo', 'f-agudo', 'Si e Dó agudos', 'Ar rápido e fino, com a língua firme.', 'G6 A6 B6 C7 B6 A6 G6'],
  ['f-mordente', 'f-ornamentos', 'Mordente', 'Desça um degrau e volte, bem depressa.', 'A5 G5 A5*900 B5 A5 B5*900 G5 F5 G5*900'],
  ['f-apogiatura', 'f-ornamentos', 'Apogiatura', 'A nota de enfeite cai na batida e escorrega para a principal.', 'B5 A5*900 A5 G5*900 C6 B5*900 A5 G5*1200'],
  ['f-corte', 'f-ornamentos', 'Corte celta', 'Um dedo levanta por um instante e separa duas notas iguais.', 'G5 A5 G5 B5 C6 B5 A5 B5 A5 G5 A5 G5'],
])

export const MORE_FLUTE = lessons('flauta', [
  [0, 'f-montar', 'Montar e guardar', 'Cuidar da flauta desde o primeiro dia', [
    ['Gire, não force', 'Encaixe as partes girando de leve. Alinhe a janela do bico com os furos da frente e vire o último furo um pouco para o dedo mínimo.'],
    ['Seque por dentro', 'Depois de tocar, passe a haste com um pano macio. Aqueça o bico na mão antes de começar: isso evita água no canal.'],
  ], 'read', YAMAHA, 'como montar e limpar flauta doce', ['O último furo está alinhado com o dedo mínimo']],
  [0, 'f-pulso', 'Achar o pulso', 'Sentir a batida antes de tocar', [
    ['O pé marca', 'Bata o pé em um passo tranquilo e não mude quando a música ficar fácil.'],
    ['Bata a melodia', 'Agora bata na tela uma vez para cada nota de Mary Had a Little Lamb.'],
  ], 'tap:mary', YAMAHA, 'como sentir o pulso da música iniciante'],
  [1, 'f-ar-leve', 'O sopro certo', 'Achar a força que não apita', [
    ['Mais leve do que parece', 'A flauta doce pede menos ar que quase todo instrumento. Sopre como quem embaça um vidro.', 'B5'],
    ['Escute o fim', 'O som deve acabar igual ao que começou. Se cai no final, o ar acabou antes da nota.'],
  ], 'drill:f-si-so', THOMANN, 'flauta doce sopro correto iniciante'],
  [1, 'f-duas-notas', 'Si e Lá', 'Trocar de nota sem apito no meio', [
    ['Um dedo só', 'Do Si para o Lá, apenas o dedo do meio desce. Deixe os outros perto dos furos.', 'B5 A5'],
    ['Junto com a língua', 'O dedo e o "du" chegam no mesmo instante. Se um atrasa, aparece um ruído.'],
  ], 'drill:f-si-la', YAMAHA, 'flauta doce si e lá iniciante'],
  [1, 'f-mary', 'A primeira música inteira', 'Ir do começo ao fim sem parar', [
    ['Poucas notas', 'Esta melodia anda por notas vizinhas. Leia o nome de cada uma antes de soprar.'],
    ['Errou, siga', 'Chegar ao fim ensina mais do que recomeçar. Conserte na segunda vez.'],
  ], 'song:mary', YAMAHA, 'mary had a little lamb flauta doce'],
  [1, 'f-quatro', 'Quatro notas da esquerda', 'Juntar o Dó agudo', [
    ['O Dó troca os dedos', 'Do Si para o Dó, o indicador sobe e o dedo do meio desce ao mesmo tempo.', 'B5 C6'],
    ['Vá e volte', 'Repita só essa troca antes de tocar a sequência inteira.', 'G5 A5 B5 C6'],
  ], 'drill:f-quatro-notas', CHART, 'flauta doce sol lá si dó exercício'],
  [1, 'f-ligar', 'Ligar duas notas', 'Tocar duas notas com um só ataque', [
    ['O arco na partitura', 'Uma curva sobre as notas pede para ligar: a língua toca a primeira, e os dedos fazem a outra.', 'B5 A5'],
    ['Dedos rápidos, ar parado', 'O ar continua igual. A troca de dedos é que precisa ser ágil.'],
  ], 'drill:f-ligado', THOMANN, 'flauta doce legato iniciante'],
  [1, 'f-cortar', 'Notas curtas', 'Deixar espaço entre as notas', [
    ['Dut', 'A língua começa a nota e volta para fechá-la. O ar fica esperando atrás dela.', 'G5 G5 A5 A5'],
    ['Dança', 'Notas curtas dão passo de dança. Tente com o pé marcando.'],
  ], 'drill:f-curtas', TONGUING, 'flauta doce staccato articulação'],
  [2, 'f-ponte-li', 'Do Sol para o Fá', 'Passar de uma mão para a outra', [
    ['A mão direita entra', 'Na flauta germânica, o Fá grave é só um dedo a mais que o Sol: o furo 4.', 'G5 F5'],
    ['Polegar direito embaixo', 'Ele não fecha furo, mas segura a flauta. Fica atrás, entre o 4 e o 5.'],
  ], 'drill:f-ponte', CHART, 'flauta doce germânica fá grave', ['Os dedos da esquerda não levantaram']],
  [2, 'f-descer', 'Descer até o Dó', 'Fechar todos os furos sem apito', [
    ['Um por um', 'Do Sol ao Dó, cada nota fecha mais um furo. Nenhum dedo de cima sai do lugar.', 'G5 F5 E5 D5 C5'],
    ['Apitou?', 'Quase sempre é um furo mal coberto. Role a polpa do dedo e sopre mais leve.'],
  ], 'drill:f-desce-tudo', YAMAHA, 'flauta doce notas graves sem apitar'],
  [2, 'f-ode', 'Ode à Alegria', 'Tocar uma melodia por graus vizinhos', [
    ['Anda de um em um', 'Quase toda nota é vizinha da anterior. É a escala em forma de música.'],
    ['Frases de quatro', 'Respire a cada quatro compassos, e não no meio da frase.'],
  ], 'song:ode', YAMAHA, 'ode à alegria flauta doce'],
  [2, 'f-arpejo', 'Dó, Mi, Sol', 'Mover vários dedos juntos', [
    ['Os dedos descem em bloco', 'Do Sol para o Mi, dois dedos fecham ao mesmo tempo. Se um atrasa, soa uma nota estranha.', 'G5 E5'],
    ['O acorde desmontado', 'Dó, Mi e Sol formam o acorde de Dó. Ele aparece em metade das músicas simples.', 'C5 E5 G5 C6'],
  ], 'drill:f-arpejo-do', CHART, 'flauta doce arpejo dó maior'],
  [2, 'f-cravo', 'O Cravo e a Rosa', 'Tocar uma cantiga em compasso de três', [
    ['Cante antes', 'Você já sabe esta de cor. Balance no um de cada compasso e só depois procure as notas.'],
    ['Respire no fim do verso', 'Cada verso cabe em um ar. Se faltar, comece mais suave.'],
  ], 'song:cravo', YAMAHA, 'o cravo brigou com a rosa flauta doce'],
  [2, 'f-tercas-li', 'A escala em terças', 'Treinar saltos que toda música usa', [
    ['Um sim, um não', 'Suba dois degraus, volte um. Diga os nomes em voz alta antes de tocar.', 'G5 B5 A5 C6'],
    ['Devagar e igual', 'O salto difícil manda na velocidade. Toque os fáceis no mesmo passo.'],
  ], 'drill:f-tercas', THOMANN, 'flauta doce escala em terças'],
  [3, 'f-ciranda', 'Ciranda, Cirandinha', 'Tocar uma cantiga de roda', [
    ['Cante antes', 'Você já sabe esta de cor. Cante uma vez e depois procure as mesmas notas na flauta.'],
    ['O Fá sustenido aparece', 'Neste tom, todo Fá é sustenido. Use a digitação que você acabou de treinar.', 'G5 F#5 G5'],
  ], 'song:ciranda', YAMAHA, 'ciranda cirandinha flauta doce'],
  [2, 'f-valsa', 'O compasso de três', 'Sentir a valsa', [
    ['Um, dois, três', 'A batida forte vem de três em três. Balance o corpo no um.'],
    ['Entrada antes do um', 'Em Amazing Grace, a primeira nota vem no três e empurra para a próxima.'],
  ], 'tap:amazing', YAMAHA, 'compasso ternário valsa como contar'],
  [3, 'f-re', 'De Ré a Lá', 'Usar o Fá sustenido grave', [
    ['Três dedos pulam', 'No Fá sustenido germânico, o furo 4 abre e os três de baixo fecham.', 'E5 F#5 G5'],
    ['Muita dança mora aqui', 'Melodias celtas e danças antigas gostam deste tom.', 'D5 E5 F#5 G5 A5'],
  ], 'drill:f-re-maior', CHART, 'flauta doce germânica fá sustenido ré maior'],
  [3, 'f-fa', 'A escala de Fá', 'Trocar o Si pelo Si bemol', [
    ['Um bemol na clave', 'O sinal no começo da pauta vale para a música inteira: todo Si vira Si bemol.', 'A5 Bb5 C6'],
    ['Os dedos cruzam', 'O dedo 2 levanta enquanto o 1, o 3 e o 4 ficam. Treine a troca com o Lá.'],
  ], 'drill:f-fa-maior', CHART, 'flauta doce escala de fá maior'],
  [3, 'f-do-sustenido', 'Dó sustenido', 'Abrir o polegar na hora certa', [
    ['Sem o polegar', 'O furo de trás fica aberto, e os dedos 1 e 2 fecham.', 'D6 C#6 D6'],
    ['Segure com os outros', 'Sem o polegar, a flauta escorrega. O lábio e a mão direita assumem o peso.'],
  ], 'drill:f-do-sus', CHART, 'flauta doce dó sustenido digitação'],
  [3, 'f-sol-sustenido', 'Sol sustenido', 'Acertar o dedo cruzado mais traiçoeiro', [
    ['Fresta no 6', 'O polegar, o 1 e o 2 fecham, o 3 abre, o 4 e o 5 fecham e o 6 fica pela metade.', 'A5 G#5 A5'],
    ['Ouça a tensão', 'Ele quer voltar para o Lá. É essa vontade que dá cor ao tom menor.'],
  ], 'drill:f-sol-sus', CHART, 'flauta doce sol sustenido digitação'],
  [3, 'f-greens', 'Scarborough Fair', 'Tocar uma melodia antiga', [
    ['Som de outra época', 'A flauta doce e esta melodia combinam: use pouco ar e notas bem ligadas.'],
    ['Descansa no Ré', 'A frase pousa no Ré, e não no Dó. É um modo antigo, e por isso soa melancólica.', 'D5 A5 E5 D5'],
  ], 'song:scarborough', THOMANN, 'scarborough fair flauta doce soprano'],
  [3, 'f-danca', 'Du e ru', 'Tocar notas rápidas com leveza', [
    ['A língua alterna', 'Em notas rápidas iguais, "du ru du ru" cansa menos e balança mais que "du du du du".', 'G5 A5 B5 C6'],
    ['Primeiro sem flauta', 'Fale a sequência em um sussurro, com ritmo, e só depois toque.'],
  ], 'drill:f-dudu', TONGUING, 'flauta doce articulação du ru barroca'],
  [4, 'f-oitavas-li', 'Uma oitava acima', 'Usar a mesma mão em duas alturas', [
    ['A fresta manda', 'Com o polegar em meio furo, o Mi e o Lá sobem uma oitava com quase os mesmos dedos.', 'E5 E6'],
    ['Ar mais rápido', 'Imagine uma linha fina de ar, e não um sopro maior.'],
  ], 'drill:f-oitavas', CHART, 'flauta doce registro agudo polegar meio furo'],
  [4, 'f-tres-agudas', 'Mi, Fá e Sol agudos', 'Andar no agudo sem quebrar', [
    ['A unha ajuda', 'Dobre o polegar e deixe a ponta entrar no furo. A abertura fica pequena e firme.', 'E6 F6 G6'],
    ['Comece com a língua', 'O agudo precisa de um "du" claro para nascer no lugar.'],
  ], 'drill:f-mi-fa-sol', THOMANN, 'flauta doce notas agudas mi fá sol'],
  [4, 'f-sol-maior-li', 'Duas mãos, dois registros', 'Tocar a escala de Sol inteira', [
    ['A passagem', 'Entre o Ré e o Mi agudos, o polegar volta ao furo em fresta e quase todos os dedos descem.', 'D6 E6 D6'],
    ['Repita só a troca', 'Dez vezes devagar valem mais que a escala inteira correndo.'],
  ], 'drill:f-sol-maior', CHART, 'flauta doce escala sol maior aguda'],
  [4, 'f-amazing', 'Amazing Grace', 'Cantar com notas longas', [
    ['Guarde ar para o fim', 'As frases são longas. Encha a barriga antes de começar cada uma.'],
    ['Suave no alto', 'No ponto mais agudo, a vontade é soprar forte. Faça o contrário.'],
  ], 'song:amazing', THOMANN, 'amazing grace flauta doce soprano'],
  [4, 'f-topo-li', 'Si e Dó agudos', 'Chegar ao topo da flauta', [
    ['Dedos leves', 'Aqui poucos furos ficam fechados. Segure a flauta com o polegar direito e o lábio.', 'A6 B6 C7'],
    ['Sem insistir', 'O agudo cansa o ouvido e o lábio. Faça poucas repetições por dia.'],
  ], 'drill:f-topo', CHART, 'flauta doce si e dó agudos digitação'],
  [5, 'f-mordente-li', 'Mordente', 'Enfeitar uma nota longa', [
    ['Vai e volta', 'Toque a nota, a de baixo e a nota de novo, muito depressa. Só a primeira tem língua.', 'A5 G5 A5'],
    ['Com moderação', 'Um enfeite no ponto alto da frase vale mais que um em cada nota.'],
  ], 'drill:f-mordente', MORDENT, 'flauta doce mordente ornamento barroco'],
  [5, 'f-apogiatura-li', 'Apogiatura', 'Criar uma pequena tensão', [
    ['Encoste antes', 'A nota de cima cai na batida e escorrega para a escrita, ligada.', 'B5 A5'],
    ['Nas cadências', 'No fim das frases barrocas, ela é quase obrigatória. Compare com e sem.'],
  ], 'drill:f-apogiatura', APPOGGIATURA, 'flauta doce apogiatura barroca'],
  [5, 'f-corte-li', 'O corte celta', 'Separar notas sem a língua', [
    ['Um piscar de dedo', 'Entre duas notas iguais, um dedo levanta e volta tão rápido que mal se ouve outra nota.', 'G5 A5 G5'],
    ['Escolha uma melodia', 'O acervo tem milhares de tunes celtas. Procure um reel lento e ponha um corte por compasso.'],
  ], 'drill:f-corte', THOMANN, 'cut ornament flauta doce whistle celta'],
  [5, 'f-gifts', 'Simple Gifts', 'Montar a sua versão', [
    ['Primeiro simples', 'Toque sem enfeite nenhum, com ar constante e articulação leve.'],
    ['Depois sua', 'Na repetição, escolha dois lugares para um trinado ou mordente. Grave e compare.'],
  ], 'song:gifts', THOMANN, 'simple gifts flauta doce'],
])
