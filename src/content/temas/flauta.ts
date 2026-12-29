import { drills, lessons } from '../mais/make.ts'
import { SOURCE as S } from '../mais/fontes.ts'
import type { Theme } from '../types.ts'

export const FLUTE_THEME_DRILLS = drills([
  // Articulação e fraseado
  ['tf-fio', 'f-sopro', 'Um fio de ar', 'Só a primeira nota de cada grupo tem língua. O ar nunca para.', 'G5*600 A5*600 B5*600 A5*600 G5*1300 B5*600 C6*600 D6*600 C6*600 B5*1300'],
  ['tf-tres-linguas', 'f-articulacao', 'Tu, du, lu', 'Três toques por nota: firme, macio e quase nada.', 'G5 G5 G5 A5 A5 A5 B5 B5 B5 A5 A5 A5 G5*900'],
  ['tf-salto-grau', 'f-articulacao', 'T no salto, D no degrau', 'Língua firme quando a melodia pula, macia quando anda.', 'G5 D6 C6 B5 A5 G5 C6 B5 A5 E5 F5 G5*900'],
  ['tf-no-silencio', 'f-articulacao', 'Trocar no silêncio', 'Muitos dedos de uma vez, todos antes do som.', 'G5 C5 G5 C5 A5 D5 A5 D5 B5 E5 G5*900'],
  ['tf-quatro-dois-um', 'f-articulacao', 'Quatro, dois, um', 'A língua não muda. Quem corre cada vez mais são os dedos.', 'G5 G5 G5 G5 A5 A5 A5 A5 B5 B5 C6 C6 D6 C6 B5 A5 G5*900'],
  ['tf-teke', 'f-articulacao', 'Te-ke', 'Alterne a ponta e o fundo da língua, sem parar o ar.', 'A5 A5 A5 A5 B5 B5 B5 B5 A5 B5 C6 B5 A5*900'],
  // Danças
  ['tf-pavana', 'f-direita', 'Passo de pavana', 'Uma longa e duas curtas, sem pressa nenhuma.', 'D5*900 F5 E5 D5*900 A5*900 G5 F5 E5*900 F5 E5 D5*1200'],
  ['tf-galharda', 'f-esquerda', 'Cinco passos', 'Quatro passos, o salto longo e a chegada.', 'D6 C6 B5 C6*900 D6 B5 A5 G5 A5*900 B5 C6 B5 A5 B5*900 G5'],
  ['tf-encher', 'f-escala', 'Encher o salto', 'Primeiro o salto seco, depois os degraus que cabem nele.', 'G5 D6 G5 A5 B5 C6 D6 D6 G5 D6 C6 B5 A5 G5*900'],
  ['tf-bourree', 'f-esquerda', 'Impulso de bourrée', 'Duas curtas empurram para a longa.', 'B5 C6 D6*700 B5 C6 D6*700 C6 B5 A5*700 A5 B5 G5*900'],
  ['tf-desigual', 'f-articulacao', 'Pares desiguais', 'Pense "tu-Du": a segunda do par é a que pousa.', 'G5 A5 B5 C6 D6 C6 B5 A5 B5 A5 G5 A5 G5*900'],
  ['tf-cadencia', 'f-ornamentos', 'Trinado de cadência', 'Comece pela nota de cima e termine passando pela de baixo.', 'B5 A5 B5 A5 G5 A5 G5*900 C6 B5 C6 B5 A5 B5 A5*900 G5*1200'],
  // Celta
  ['tf-batida', 'f-ornamentos', 'A batida', 'O dedo de baixo quica no furo e divide a nota em duas.', 'A5 G5 A5 A5 G5 A5 B5 A5 B5 B5 A5 B5 A5 G5*900'],
  ['tf-escorregar', 'f-ornamentos', 'Chegar escorregando', 'O dedo sai de lado, devagar, e a nota sobe até o lugar.', 'G5 A5*800 G5 A5*800 A5 B5*800 A5 G5*1200'],
  ['tf-rolo', 'f-ornamentos', 'Rolo longo', 'Nota, corte, nota, batida, nota. Uma língua só para tudo.', 'A5 B5 A5 G5 A5*700 A5 B5 A5 G5 A5*700 G5*1000'],
  // Digitação cruzada
  ['tf-troca-fa', 'f-alteracoes', 'Entrar e sair do Fá sustenido', 'O furo 4 abre, os três de baixo fecham. Tudo no mesmo instante.', 'E5 F#5 E5 F#5 G5 F#5 G5 F#5 E5 F#5 D5'],
  ['tf-re-oitava', 'f-alteracoes', 'Ré maior, de ponta a ponta', 'Dois sustenidos: Fá embaixo, Dó em cima.', 'D5 E5 F#5 G5 A5 B5 C#6 D6 C#6 B5 A5 G5 F#5 E5 D5'],
  ['tf-sol-menor', 'f-alteracoes', 'Sol menor', 'Si bemol, Mi bemol e o Fá sustenido que puxa para casa.', 'G5 A5 Bb5 A5 G5 F#5 G5 D5 Eb5 F#5 G5*900'],
  ['tf-cromatica', 'f-alteracoes', 'De meio em meio tom', 'Metade destas notas tem dedo cruzado. Vá uma por uma.', 'G5 G#5 A5 Bb5 B5 C6 C#6 D6 C#6 C6 B5 Bb5 A5 G#5 G5'],
  ['tf-fa-sus-agudo', 'f-agudo', 'Fá sustenido agudo', 'O polegar em fresta não muda. Só a mão direita se rearruma.', 'E6 F#6 G6 F#6 E6 D6 E6 F#6 G6*900'],
])

export const FLUTE_THEME_LESSONS = lessons('flauta', [
  // Articulação e fraseado
  [1, 'tf-legato', 'Um fio de ar', 'Manter o ar vivo entre uma nota e outra', [
    ['A frase é uma nota só', 'Sopre como em uma nota longa e deixe os dedos mudarem o caminho. O ar não sabe que as notas trocaram.', 'G5*500 A5*500 B5*500 A5*500 G5*1200'],
    ['Dedos rápidos, música lenta', 'Mesmo devagar, a troca dos dedos é ágil. Dedo lento deixa um buraco no som.'],
  ], 'drill:tf-fio', S.tone, 'flauta doce legato respiração frase', ['O ar não parou na troca de nota']],
  [2, 'tf-tu-du-lu', 'Tu, du, lu', 'Escolher como a nota começa', [
    ['Três portas', '"Tu" abre com um estalo pequeno. "Du" quase não corta o ar. "Lu" só encosta.', 'G5 G5 G5'],
    ['O T nunca explode', 'Encoste só a ponta da língua. Se a nota pula de altura, foi T demais.'],
    ['Nas graves, D', 'De Fá para baixo, prefira "du". O T forte faz a nota grave apitar.', 'F5 E5 D5 C5*900'],
  ], 'drill:tf-tres-linguas', S.articulation, 'flauta doce articulação tu du lu'],
  [2, 'tf-escolher', 'T no salto, D no degrau', 'Deixar a melodia escolher a língua', [
    ['Olhe o desenho', 'Se a próxima nota está longe, comece com "tu". Se é vizinha, "du" basta.', 'G5 D6 C6 B5 A5 G5'],
    ['Repetida pede T', 'Duas notas iguais em seguida se confundem. O "tu" separa.', 'D6 D6 C6 C6 B5'],
  ], 'drill:tf-salto-grau', S.articulation, 'flauta doce articulação saltos e graus conjuntos'],
  [3, 'tf-silencio', 'Trocar no silêncio', 'Esconder a mudança de muitos dedos', [
    ['Há um buraquinho', 'Entre duas notas articuladas existe um silêncio minúsculo. É nele que os dedos trabalham.', 'G5*450 z*150 C5*450 z*150 G5*450'],
    ['Se ouviu uma nota estranha', 'Um dedo chegou depois da língua. Aumente o silêncio, acerte e vá fechando de novo.'],
  ], 'drill:tf-no-silencio', S.recorder, 'coordenação língua e dedos flauta doce', ['Nenhuma nota estranha apareceu na troca']],
  [3, 'tf-quatro', 'Quatro, dois, um', 'Juntar a língua e os dedos aos poucos', [
    ['A língua é o relógio', 'Quatro toques em cada nota. Depois dois. Depois um. O tamanho do toque não muda.', 'G5*300 G5*300 G5*300 G5*300 A5*300 A5*300 B5*300 B5*300 C6*300 B5*300 A5*300 G5*600'],
    ['Travou no um?', 'Volte ao dois. É lá que os dedos aprendem a chegar no tempo.'],
  ], 'drill:tf-quatro-dois-um', S.articulation, 'exercício coordenação língua dedos flauta doce'],
  [4, 'tf-teke-li', 'Te-ke', 'Dobrar a velocidade da língua', [
    ['Ponta e fundo', '"Te" usa a ponta da língua, "ke" usa o fundo. Enquanto uma trabalha, a outra descansa.', 'A5*180 A5*180 A5*180 A5*180 B5*180 B5*180 B5*180 B5*180 A5*600'],
    ['O K perto dos dentes', 'Traga o "ke" para a frente, na altura dos últimos dentes. Lá atrás, ele engasga.'],
    ['Quer mais macio?', 'Troque por "de-gue". O gesto é o mesmo, o som fica redondo.'],
  ], 'drill:tf-teke', S.articulation, 'golpe duplo flauta doce te ke', ['O ar continuou firme atrás da língua']],
  [4, 'tf-ninar', 'Canção de Ninar', 'Cantar uma frase inteira com a flauta', [
    ['Língua de pluma', 'Use "du" em quase tudo. A criança está dormindo.'],
    ['Respire onde a letra respira', 'Cante primeiro. O lugar em que você toma ar cantando é o mesmo na flauta.'],
  ], 'song:ninar', S.tone, 'canção de ninar brahms flauta doce'],

  // Danças antigas
  [3, 'tf-pavana-li', 'Pavana', 'Andar em passo lento e nobre', [
    ['Longa, curta, curta', 'O tambor da pavana faz um passo longo e dois curtos. A melodia anda junto, sem correr.', 'D5*1200 F5*600 E5*600 D5*1200 A5*1200', '4/4 F'],
    ['Peso no começo da longa', 'Ataque a nota longa com clareza e deixe o ar seguir igual até o fim.'],
  ], 'drill:tf-pavana', S.pavane, 'pavana renascentista flauta doce'],
  [3, 'tf-galharda-li', 'Galharda', 'Saltar depois da pavana', [
    ['Cinco passos em seis tempos', 'São quatro passos, um salto e a chegada. Durante o salto a nota espera no ar.', 'D6*600 C6*600 B5*600 C6*900 B5*300 A5*600 G5*600 A5*600 B5*600 A5*1200 G5*600', '3/4 C'],
    ['Leve', 'A pavana arrasta os pés. A galharda pula. Encurte as notas dos passos para dar espaço ao salto.'],
  ], 'drill:tf-galharda', S.galliard, 'galharda renascentista dança cinco passos'],
  [3, 'tf-encher-li', 'Encher o salto', 'Enfeitar como um músico da Renascença', [
    ['O salto nu', 'Entre Sol e Ré existe um espaço vazio.', 'G5*1200 D6*1200'],
    ['Com degraus', 'Quem tocava dança enchia esse espaço com notas rápidas, sem mudar o tempo.', 'G5*300 A5*300 B5*300 C6*300 D6*1200'],
    ['Só na repetição', 'Primeiro toque simples, para todos conhecerem a melodia. Depois, encha.'],
  ], 'drill:tf-encher', S.ornament, 'diminuições renascentistas flauta doce'],
  [3, 'tf-bourree-li', 'Bourrée', 'Começar antes da batida forte', [
    ['O impulso', 'A bourrée começa um tempo antes do compasso. Essas notas correm para a primeira batida.', 'B5*300 C6*300 D6*600 B5*300 C6*300 D6*600 C6*300 B5*300 A5*1200'],
    ['Respire antes do impulso', 'Nunca entre ele e a batida forte. Cortar ali é como tropeçar.'],
  ], 'drill:tf-bourree', S.bourree, 'bourrée flauta doce anacruse'],
  [3, 'tf-minueto', 'Minueto em Sol', 'Dar elegância ao compasso de três', [
    ['O tom mudou', 'O original é em Sol. Aqui ele vai para Ré, para a melodia caber na flauta. Por isso aparecem Fá e Dó sustenidos.', 'A5 D5 E5 F#5 G5 A5'],
    ['Duas metades', 'O minueto tem duas partes, e cada uma se repete. Use a repetição para tocar mais suave.'],
    ['Um passo por compasso', 'Sinta uma batida grande a cada três notas. Contar todas deixa a dança pesada.'],
  ], 'song:minueto', S.minuet, 'minueto em sol petzold flauta doce'],
  [4, 'tf-desigual-li', 'Notas desiguais', 'Tocar colcheias à francesa', [
    ['Escritas iguais, tocadas não', 'Na França barroca, colcheias que andavam por graus vizinhos balançavam: longa e curta. Ouça as duas maneiras.', 'G5*300 A5*300 B5*300 C6*300 D6*600 z*300 G5*380 A5*220 B5*380 C6*220 D6*600'],
    ['A língua ajuda', 'Diga "tu" na curta e "Du" na longa que vem depois. O balanço aparece sozinho.'],
    ['Não em toda parte', 'Saltos e finais de frase voltam a ser iguais.'],
  ], 'drill:tf-desigual', S.inegales, 'notes inégales barroco francês flauta'],
  [4, 'tf-cadencia-li', 'O trinado que fecha a frase', 'Terminar como no barroco', [
    ['Comece por cima', 'O trinado barroco costuma nascer na nota de cima. Ela aperta, e a de baixo solta.', 'B5*300 A5*300 B5*200 A5*200 B5*150 A5*150 G5*150 A5*150 G5*1200'],
    ['Devagar, depois rápido', 'Demore nas primeiras voltas. O trinado acelera e termina passando pela nota de baixo.'],
  ], 'drill:tf-cadencia', S.trill, 'trinado barroco cadência flauta doce'],
  [4, 'tf-greens', 'Greensleeves', 'Tocar a melodia mais famosa da Renascença', [
    ['Balanço de barco', 'A nota longa e a curta se alternam como em um barco parado. Não aperte as curtas.'],
    ['Duas vezes, dois jeitos', 'Na primeira, sem enfeite. Na segunda, encha um salto e faça um trinado no fim.'],
  ], 'song:greensleeves', S.ornament, 'greensleeves flauta doce soprano'],

  // Sopro celta
  [3, 'tf-skye', 'Skye Boat Song', 'Cantar uma ária lenta', [
    ['Um barco', 'O compasso balança de lado a lado. Deixe a primeira nota de cada balanço um pouco mais longa.'],
    ['Guarde os enfeites', 'Por enquanto, só ar e melodia. As próximas lições trazem o que pôr aqui.'],
  ], 'song:skye', S.whistle, 'skye boat song flauta doce'],
  [3, 'tf-jiga', 'Dois grupos de três', 'Sentir a jiga no pé', [
    ['Duas batidas, seis notas', 'O pé bate duas vezes por compasso, e em cada batida cabem três notas.', 'G5*200 A5*200 B5*200 D6*200 B5*200 A5*200 G5*600'],
    ['Bata a jiga', 'Conte "um-dois-três, dois-dois-três" e bata o começo de The Irish Washerwoman.'],
  ], 'tap:washer', S.jig, 'jiga irlandesa ritmo 6/8 como contar'],
  [3, 'tf-washer', 'The Irish Washerwoman', 'Tocar a primeira jiga', [
    ['Língua econômica', 'Os flautistas irlandeses quase não usam a língua. Toque-a na primeira de cada três e ligue as outras.', 'G5*200 A5*200 B5*200 A5*200 B5*200 C6*200 B5*600'],
    ['De quatro em quatro', 'Aprenda quatro compassos por vez. A jiga é feita de blocos que voltam.'],
  ], 'song:washer', S.jig, 'irish washerwoman flauta doce'],
  [4, 'tf-batida-li', 'A batida', 'Separar notas com um dedo que quica', [
    ['O contrário do corte', 'O corte levanta um dedo. A batida derruba o dedo de baixo no furo e tira na mesma hora.', 'A5*500 G5*90 A5*700'],
    ['Como numa chapa quente', 'O dedo cai solto, a partir da base, e volta. Quanto mais curta, mais nítida.'],
    ['No whistle e aqui', 'A técnica nasceu na flauta irlandesa de metal. Na flauta doce o gesto é o mesmo.'],
  ], 'drill:tf-batida', S.taps, 'tin whistle tap strike ornamento', ['O dedo quicou sem apertar o furo']],
  [4, 'tf-escorregar-li', 'Chegar escorregando', 'Subir até a nota sem degrau', [
    ['Descubra o furo aos poucos', 'Em vez de levantar o dedo, deslize-o para o lado. A nota sobe como uma voz.', 'G5*250 A5*900 A5*250 B5*900'],
    ['Uma por frase', 'Escolha a nota mais importante e escorregue só nela. Em todas, vira careta.'],
  ], 'drill:tf-escorregar', S.slides, 'tin whistle slide como fazer'],
  [4, 'tf-sally', 'Down by the Sally Gardens', 'Enfeitar uma canção lenta', [
    ['Simples primeiro', 'Toque uma vez inteira com o ar bem ligado, sem ornamento.'],
    ['Três enfeites', 'Na segunda vez, escolha um corte, uma batida e um escorregão. Três na música toda.'],
  ], 'song:sally', S.taps, 'down by the sally gardens flauta', ['Escolhi os lugares antes de tocar']],
  [5, 'tf-rolo-li', 'O rolo', 'Transformar uma nota longa em ritmo', [
    ['Três vezes a mesma nota', 'O rolo divide uma nota longa em três. O corte começa a segunda e a batida começa a terceira.', 'A5*300 B5*60 A5*300 G5*60 A5*400'],
    ['Primeiro, enorme', 'Toque os enfeites como notas de verdade, bem devagar. Eles encolhem sozinhos com a prática.'],
    ['Uma língua', 'Só a primeira nota tem ataque. O resto é dedo.'],
  ], 'drill:tf-rolo', S.rolls, 'long roll tin whistle passo a passo', ['O corte e a batida caíram no tempo']],
  [5, 'tf-maggie', 'Drowsy Maggie', 'Fechar com um reel', [
    ['Fluxo constante', 'O reel corre em notas iguais, com apoio na primeira e na terceira batida. Não balance.'],
    ['Lento o bastante', 'Escolha uma velocidade em que nenhuma nota tropece. O reel fica rápido quando fica igual.'],
  ], 'song:maggie', S.reel, 'drowsy maggie flauta doce lento'],

  // Ler partitura
  [0, 'tf-pauta', 'Cinco linhas e uma clave', 'Achar o Sol e seus vizinhos', [
    ['A clave aponta o Sol', 'O caracol se enrola na segunda linha, contando de baixo. É ali que mora o Sol.', 'G5*2400', '4/4 C'],
    ['Linha, espaço, linha', 'O Lá mora no espaço logo acima. O Si, na linha do meio.', 'G5*600 A5*600 B5*1200', '4/4 C'],
    ['Uma oitava de diferença', 'A flauta soprano soa oito notas acima do que está escrito. Você não precisa fazer nada: é só a pauta que fica mais limpa.'],
  ], 'read:G5 A5 B5', S.clef, 'clave de sol como ler pauta iniciante'],
  [1, 'tf-duracao', 'Quanto dura cada nota', 'Reconhecer semibreve, mínima, semínima e colcheia', [
    ['Cada uma vale metade', 'Bola vazia sem haste: quatro batidas. Com haste: duas. Cheia: uma. Com bandeirinha: meia.', 'G5*2400 G5*1200 G5*1200 G5*600 G5*600 G5*600 G5*600 G5*300 G5*300 G5*300 G5*300 G5*300 G5*300 G5*300 G5*300', '4/4 C'],
    ['Colcheias se abraçam', 'Duas ou mais colcheias trocam a bandeirinha por uma barra em comum.', 'G5*300 A5*300 B5*300 A5*300 G5*1200', '4/4 C'],
    ['Agora com as mãos', 'Bata Lightly Row: duas curtas e uma longa, várias vezes.', 'D6*600 B5*600 B5*1200 C6*600 A5*600 A5*1200', '4/4 G'],
  ], 'tap:lightly', S.value, 'semibreve mínima semínima colcheia explicação'],
  [1, 'tf-acima', 'Do Sol ao Ré', 'Ler as notas da mão esquerda', [
    ['Sobe a nota, sobe na pauta', 'Lá no espaço, Si na linha do meio, Dó no espaço, Ré na quarta linha.', 'G5*600 A5*600 B5*600 C6*600 D6*2400', '4/4 C'],
    ['Leia o desenho', 'Notas em escada são vizinhas. Quando uma linha é pulada, é um salto de terça.', 'G5*600 B5*600 D6*1200', '4/4 C'],
  ], 'read:G5 A5 B5 C6 D6', S.clef, 'ler notas clave de sol sol lá si dó ré'],
  [2, 'tf-abaixo', 'Do Fá ao Dó grave', 'Ler as notas da mão direita', [
    ['Descendo da segunda linha', 'Fá no primeiro espaço, Mi na primeira linha, Ré pendurado embaixo.', 'G5*600 F5*600 E5*600 D5*600', '4/4 C'],
    ['O Dó tem linha própria', 'A pauta acabou, então ele ganha um tracinho só para ele. Chama linha suplementar.', 'D5*600 C5*1800', '4/4 C'],
  ], 'read:C5 D5 E5 F5 G5', S.ledger, 'linhas suplementares dó central pauta'],
  [2, 'tf-compasso', 'A fração do começo', 'Saber quantas batidas cabem no compasso', [
    ['O número de cima conta', 'Quatro batidas por compasso, ou três. O de baixo diz qual nota vale uma batida: 4 é a semínima.', 'G5*600 A5*600 B5*600 G5*600 A5*1200 G5*1200', '4/4 C'],
    ['Em três', 'Agora cabem três. As barras verticais separam os grupos.', 'G5*600 B5*600 B5*600 A5*600 C6*600 C6*600 B5*1800', '3/4 C'],
    ['Bata em três', 'O Cravo e a Rosa começa antes da primeira barra. Ache a batida forte.'],
  ], 'tap:cravo', S.meter, 'fração de compasso 3/4 4/4 explicação'],
  [2, 'tf-ponto', 'O ponto que aumenta', 'Ler a semínima pontuada', [
    ['Mais metade', 'Um ponto ao lado da nota soma metade do valor dela. Uma batida vira uma e meia.', 'B5*900 A5*300 A5*1200', '4/4 C'],
    ['Quem completa é a colcheia', 'Uma e meia, mais meia: duas batidas certinhas. Conte "um, dois-e".', 'G5*900 A5*300 B5*600 G5*600', '4/4 C'],
    ['Está na Ode à Alegria', 'O fim de cada frase usa esse par. Bata e escute.'],
  ], 'tap:ode', S.value, 'semínima pontuada colcheia ritmo'],
  [3, 'tf-armadura', 'Sustenidos na clave', 'Lembrar do sinal que vale para tudo', [
    ['Escrito uma vez só', 'Um sustenido ao lado da clave, na linha do Fá: todo Fá da música é sustenido, em qualquer altura.', 'G5*600 F#5*600 G5*600 A5*600 B5*2400', '4/4 G'],
    ['Um bemol', 'Aqui quem muda é o Si. O tom é Fá maior ou Ré menor.', 'A5*600 Bb5*600 A5*600 G5*600 F5*2400', '4/4 F'],
    ['Olhe antes de tocar', 'Antes da primeira nota, diga em voz alta: que nota muda nesta música?'],
  ], 'read:F#5 G5 A5 Bb5 B5 D6', S.signature, 'armadura de clave sustenidos bemóis'],
  [4, 'tf-pauta-alta', 'Acima da pauta', 'Ler as notas agudas', [
    ['As últimas da pauta', 'Mi no quarto espaço, Fá na quinta linha, Sol pousado em cima dela.', 'D6*600 E6*600 F6*600 G6*600', '4/4 C'],
    ['O Lá ganha um traço', 'Acima do Sol, a nota volta a precisar de linha suplementar.', 'G6*600 A6*1800', '4/4 C'],
  ], 'read:D6 E6 F6 G6 A6', S.ledger, 'notas agudas clave de sol linhas suplementares'],
  [2, 'tf-vista', 'À primeira vista', 'Tocar algo que você nunca leu', [
    ['Mais fácil do que você toca', 'Para ler de primeira, escolha música abaixo do seu nível. Aqui são quatro notas.'],
    ['Trinta segundos parado', 'Olhe a fração, a armadura e a nota mais aguda. Ouça por dentro antes de soprar.', 'C6*300 C6*300 G5*300 G5*300 A5*300 A5*300 G5*300 G5*300', '2/4 C'],
    ['Olhos à frente', 'Leia a nota seguinte enquanto toca esta. Se errar, siga. Na página de cada música dá para abrir a partitura inteira.'],
  ], 'song:trem', S.sight, 'leitura à primeira vista flauta doce iniciante'],

  // Dedos cruzados
  [3, 'tf-troca-fa-li', 'Entrar e sair do Fá sustenido', 'Fazer quatro dedos chegarem juntos', [
    ['O preço da germânica', 'Este sistema deixou o Fá fácil. Em troca, o Fá sustenido ficou com quatro dedos trabalhando.', 'F5 F#5'],
    ['Vindo do Mi', 'O dedo 4 sobe enquanto o 6 e o 7 descem. Treine sem soprar até ouvir um só estalo nos furos.', 'E5 F#5 E5'],
    ['Vindo do Sol', 'Aqui três dedos descem de uma vez, e o 4 fica no ar.', 'G5 F#5 G5'],
  ], 'drill:tf-troca-fa', S.german, 'fá sustenido flauta doce germânica digitação', ['Os dedos 5, 6 e 7 chegaram juntos']],
  [3, 'tf-re-oitava-li', 'Ré maior, de ponta a ponta', 'Tocar o tom preferido das danças', [
    ['Dois sustenidos', 'Fá e Dó. O de baixo cruza os dedos, o de cima abre o polegar.', 'E5 F#5 G5 B5 C#6 D6'],
    ['Pare antes do tropeço', 'Suba até a nota anterior à difícil e pare. Pense na digitação. Só então toque.'],
  ], 'drill:tf-re-oitava', S.recorder, 'escala ré maior flauta doce soprano'],
  [4, 'tf-sol-menor-li', 'Sol menor', 'Juntar três dedos cruzados', [
    ['Si bemol e Mi bemol', 'Os dois escurecem a escala. O Mi bemol pede meio furo no 6.', 'G5 A5 Bb5 D5 Eb5'],
    ['O Fá sustenido chama', 'No tom menor, a sétima sobe meio tom para puxar de volta ao Sol.', 'G5 F#5 G5*900'],
    ['Um salto estranho', 'De Mi bemol a Fá sustenido o espaço é maior que um degrau. É daí que vem o ar oriental.', 'Eb5 F#5 G5'],
  ], 'drill:tf-sol-menor', S.minor, 'escala sol menor harmônica flauta doce'],
  [4, 'tf-cromatica-li', 'De meio em meio tom', 'Conhecer todos os dedos cruzados do meio', [
    ['Por que cruzar', 'A flauta doce não tem chaves. Para achar a nota entre dois furos, abre-se um e fecham-se os de baixo.', 'A5 Bb5 B5'],
    ['Mais fechadas no som', 'As notas cruzadas saem mais veladas que as outras. É assim mesmo: não force o ar.', 'G5 G#5 A5'],
  ], 'drill:tf-cromatica', S.recorder, 'escala cromática flauta doce soprano digitação'],
  [4, 'tf-fa-sus-li', 'Fá sustenido agudo', 'Levar o dedo cruzado para o alto', [
    ['Mão direita nova', 'No agudo a digitação é outra. Veja o desenho antes de tocar e feche os furos sem soprar.', 'F#6'],
    ['Entre o Mi e o Sol', 'Não mexa no polegar. Se ele abrir demais, a nota quebra para baixo.', 'E6 F#6 G6'],
  ], 'drill:tf-fa-sus-agudo', S.german, 'fá sustenido agudo flauta doce germânica', ['A fresta do polegar ficou do mesmo tamanho']],
  [4, 'tf-lua', 'Lua Branca', 'Usar os dedos cruzados em uma canção', [
    ['Três bemóis', 'Neste tom a modinha de Chiquinha Gonzaga pede Mi, Lá e Si bemóis. O Lá bemol tem os mesmos dedos do Sol sustenido.', 'D5 Eb5 F5 G5 Ab5'],
    ['Dois compassos por vez', 'Junte só quando o par sair três vezes sem tropeço.'],
  ], 'song:lua', S.recorder, 'lua branca chiquinha gonzaga flauta doce'],
])

export const FLUTE_THEMES: Theme[] = [
  {
    id: 'pauta', instrument: 'flauta', name: 'Ler partitura', level: 0, art: 'inicial-g',
    text: 'Da clave de sol à leitura de primeira, uma ideia por vez.',
    lessons: ['tf-pauta', 'tf-duracao', 'tf-acima', 'tf-abaixo', 'tf-compasso', 'tf-ponto', 'tf-vista', 'tf-armadura', 'tf-pauta-alta'],
    able: ['Dizer o nome de qualquer nota da flauta na pauta', 'Contar durações, pontos e compassos', 'Conferir a armadura antes de tocar', 'Tocar uma cantiga à primeira vista'],
    songs: ['trem', 'lightly', 'cravo'],
  },
  {
    id: 'frase', instrument: 'flauta', name: 'Articulação e frase', level: 1, art: 'moca-com-flauta',
    text: 'A língua e o ar: o que separa tocar notas de contar uma história.',
    lessons: ['tf-legato', 'f-cortar', 'tf-tu-du-lu', 'tf-escolher', 'tf-silencio', 'tf-quatro', 'tf-teke-li', 'tf-ninar'],
    able: ['Escolher entre tu, du e lu', 'Trocar muitos dedos sem ruído', 'Tocar notas repetidas rápidas', 'Levar uma frase longa em um só ar'],
    songs: ['ninar', 'largo', 'long'],
  },
  {
    id: 'dancas', instrument: 'flauta', name: 'Danças antigas', level: 3, art: 'mascarada-tochas',
    text: 'Pavana, galharda, bourrée e minueto, com os enfeites de cada época.',
    lessons: ['tf-pavana-li', 'tf-galharda-li', 'tf-encher-li', 'tf-bourree-li', 'tf-minueto', 'tf-desigual-li', 'tf-cadencia-li', 'f-apogiatura-li', 'tf-greens'],
    able: ['Dar a cada dança o passo dela', 'Encher um salto com notas rápidas', 'Fechar uma frase com trinado', 'Montar uma repetição enfeitada'],
    songs: ['minueto', 'greensleeves', 'scarborough'],
  },
  {
    id: 'celta', instrument: 'flauta', name: 'Sopro celta', level: 3, art: 'anjo-com-harpa',
    text: 'Árias, jigas e reels, com cortes, batidas e escorregões no lugar da língua.',
    lessons: ['f-re', 'tf-skye', 'tf-jiga', 'tf-washer', 'f-corte-li', 'tf-batida-li', 'tf-escorregar-li', 'tf-sally', 'tf-rolo-li', 'tf-maggie'],
    able: ['Separar notas com os dedos', 'Balançar uma jiga', 'Enfeitar uma ária sem exagero', 'Tocar um rolo dentro do tempo'],
    songs: ['sally', 'swallow', 'carolan'],
  },
  {
    id: 'cruzados', instrument: 'flauta', name: 'Dedos cruzados', level: 3, art: 'brocado-ogivas',
    text: 'Os sustenidos e bemóis da flauta germânica, sem medo e sem nota falsa.',
    lessons: ['f-sustenido', 'tf-troca-fa-li', 'f-bemol', 'tf-re-oitava-li', 'tf-sol-menor-li', 'tf-cromatica-li', 'tf-fa-sus-li', 'tf-lua'],
    able: ['Entrar no Fá sustenido por qualquer lado', 'Tocar em Ré maior e em Sol menor', 'Subir de meio em meio tom', 'Ler uma canção cheia de acidentes'],
    songs: ['lua', 'rua', 'teresinha'],
  },
]
