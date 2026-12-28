import { SOURCE } from './mais/fontes.ts'
import { MORE_HARP, MORE_HARP_DRILLS } from './mais/gaita.ts'
import { byLevel } from './mais/make.ts'
import type { Course, Drill, Jam, Skill } from './types.ts'

export const HARP_SKILLS = {
  respirar: { name: 'Notas longas', tip: 'Sustentar o som com ar constante', level: 1 },
  soprar: { name: 'Nota limpa soprada', tip: 'Um furo de cada vez, soprando', level: 1 },
  aspirar: { name: 'Nota limpa aspirada', tip: 'Puxar o ar sem dobrar a nota', level: 1 },
  vizinhos: { name: 'Mudar de furo', tip: 'Andar para o lado sem tocar dois furos', level: 1 },
  alternar: { name: 'Soprar e aspirar', tip: 'Trocar a direção do ar no lugar certo', level: 1 },
  escala: { name: 'Escala de Dó', tip: 'As oito notas, do 4 ao 7', level: 1 },
  ritmo: { name: 'Tocar no tempo', tip: 'Acompanhar o metrônomo', level: 1 },
  articulacao: { name: 'Articular com a língua', tip: 'Separar notas rápidas ou repetidas', level: 2 },
  saltos: { name: 'Saltar furos', tip: 'Pular furos e cair no lugar certo', level: 2 },
  agudos: { name: 'Furos agudos', tip: 'Do 7 ao 10, com pouco ar', level: 2 },
  graves: { name: 'Furos graves', tip: 'Do 1 ao 3, com a boca aberta por dentro', level: 2 },
  acordes: { name: 'Acordes e trem', tip: 'Dois ou três furos juntos, de propósito', level: 2 },
  maos: { name: 'Vibrato de mãos', tip: 'Abrir e fechar a concha', level: 2 },
  segunda: { name: 'Segunda posição', tip: 'Tocar em Sol na gaita em Dó', level: 3 },
  bends: { name: 'Primeiros bends', tip: 'Descer meio tom nos furos 4, 6 e 3', level: 3 },
  blues: { name: 'Frases de blues', tip: 'A escala de blues na segunda posição', level: 3 },
  'bends-fundos': { name: 'Bends profundos', tip: 'Descer nos furos 1, 2 e 3 até o fim', level: 4 },
  precisao: { name: 'Bends afinados', tip: 'Parar o bend na nota exata', level: 4 },
  garganta: { name: 'Vibrato de garganta', tip: 'Fazer a nota ondular com o ar', level: 4 },
  lingua: { name: 'Bloqueio de língua', tip: 'Tapar furos com a língua', level: 4 },
  oitavas: { name: 'Oitavas', tip: 'Duas notas iguais em alturas diferentes', level: 4 },
  'bends-soprados': { name: 'Bends soprados', tip: 'Descer soprando nos furos 8, 9 e 10', level: 5 },
  terceira: { name: 'Terceira posição', tip: 'Tocar em Ré menor na gaita em Dó', level: 5 },
  improviso: { name: 'Improvisar', tip: 'Criar frases sobre uma base', level: 5 },
  overblow: { name: 'Overblow', tip: 'Tirar as notas que faltam na gaita', level: 5 },
} satisfies Record<string, Skill>

const drill = (id: string, skill: keyof typeof HARP_SKILLS, title: string, tip: string, notes: string, tolerance?: number): Drill => ({
  id, skill, title, tip, notes, ...(tolerance ? { tolerance } : {}),
})

export const HARP_DRILLS: Drill[] = [
  drill('longas-sopro', 'respirar', 'Notas longas soprando', 'Encha a barriga de ar e solte devagar, sem empurrar.', '4*2000 5*2000 6*2000 4*2500'),
  drill('longas-ar', 'respirar', 'Notas longas nos dois sentidos', 'O volume fica igual do começo ao fim.', '4*2000 -4*2000 5*2000 -5*2000'),
  drill('limpa-sopro', 'soprar', 'Um furo por vez', 'Lábios soltos e gaita bem dentro da boca.', '4 5 6 4 6 5 4 5 6 4'),
  drill('limpa-ar', 'aspirar', 'Aspirar sem dobrar', 'Língua baixa e ar leve, como quem boceja.', '-4*900 -5*900 -6*900 -4*900 -5*900 -4*900'),
  drill('furo-2', 'aspirar', 'O furo 2 aspirado', 'Toque o 3 soprando. Sem mudar a boca, vá ao 2 e puxe o ar de leve.', '3*900 -2*900 3*900 -2*900 -1*900 -2*1200'),
  drill('vizinhos-sopro', 'vizinhos', 'Passear pelos furos', 'Mova a gaita, não a cabeça.', '4 5 6 5 4 5 6 7 6 5 4'),
  drill('vizinhos-ar', 'vizinhos', 'Passear aspirando', 'Mova a gaita, não a cabeça.', '-4 -5 -6 -5 -4 -5 -6 -5 -4'),
  drill('troca', 'alternar', 'Mesmo furo, dois sentidos', 'A boca fica parada. Só o ar muda.', '4 -4 4 -4 5 -5 5 -5 6 -6 6 -6'),
  drill('troca-andando', 'alternar', 'Trocar e andar', 'Confira a direção antes de tocar.', '4 -4 5 -5 6 -5 5 -4 4'),
  drill('escala-sobe', 'escala', 'Escala subindo', 'No furo 7 a ordem inverte: primeiro aspira, depois sopra.', '4 -4 5 -5 6 -6 -7 7'),
  drill('escala-completa', 'escala', 'Escala subindo e descendo', 'Sem pressa. Cada nota limpa vale mais que velocidade.', '4 -4 5 -5 6 -6 -7 7 7 -7 -6 6 -5 5 -4 4'),
  drill('repetidas', 'articulacao', 'Notas repetidas', 'Diga "tu" ou "du" sem voz a cada nota.', '4 4 4 -4 -4 -4 5 5 5 -5 -5 -5 6 6 6'),
  drill('salto-um', 'saltos', 'Pular um furo', 'Olhe para onde vai antes de sair.', '4 6 4 6 5 7 5 7 6 4 7 5 4'),
  drill('salto-arpejo', 'saltos', 'Acorde nota por nota', 'Tudo soprado: só a gaita anda.', '4 5 6 7 6 5 4 6 5 7 4'),
  drill('agudos-escala', 'agudos', 'Escala no agudo', 'Quanto mais agudo, menos ar.', '7 -8 8 -9 9 -9 8 -8 7'),
  drill('agudos-topo', 'agudos', 'Até o furo 10', 'Lábios soltos. Se apitar, alivie.', '7 8 9 -10 10 -10 9 8 7'),
  drill('graves-sopro', 'graves', 'Descer ao furo 1', 'Mandíbula solta e ar quente, sem empurrar.', '4 3 2 1 2 3 4 3 2 1'),
  drill('graves-escala', 'graves', 'Graves nos dois sentidos', 'A palheta grave demora um instante para responder.', '4 -3 -2 2 -1 1 -1 2 -2 -3 4'),
  drill('concha', 'maos', 'Notas longas com as mãos', 'Abra e feche a mão direita enquanto a nota soa.', '4*2500 -4*2500 5*2500 6*2500 5*3000'),
  drill('segunda-escala', 'segunda', 'Escala da segunda posição', 'Começa e termina em Sol.', '-2 -3 4 -4 5 -5 6 -5 5 -4 4 -3 -2'),
  drill('segunda-pent', 'segunda', 'Cinco notas em Sol', 'Boa para inventar melodias.', '-2 -3 -4 5 6 5 -4 -3 -2'),
  drill('bend-4', 'bends', 'O bend do furo 4', 'Puxe a nota limpa e diga "i" para "u" por dentro.', "-4*600 -4'*500 -4*600 -4'*500 -4*600 -4'*800"),
  drill('bend-6', 'bends', 'O bend do furo 6', 'O movimento é menor que no 4.', "-6*600 -6'*500 -6*600 -6'*500 -6*600"),
  drill('bend-3', 'bends', 'Meio tom no furo 3', 'Pare logo no começo da descida.', "-3*600 -3'*500 -3*600 -3'*500 -3*600"),
  drill('escala-blues', 'blues', 'Escala de blues', 'Sol, Si bemol, Dó, Dó sustenido, Ré, Fá, Sol.', "-2 -3' 4 -4' -4 -5 6 -5 -4 -4' 4 -3' -2"),
  drill('riff', 'blues', 'Um riff de blues', 'Curto e repetido, como uma pergunta.', "-2 -2 -3' 4 -3' -2 -2 -4 -4' 4 -3' -2"),
  drill('bend-2', 'bends-fundos', 'Descer no furo 2', 'Puxe a língua para trás aos poucos.', "-2*600 -2'*500 -2''*500 -2*600 -2''*700"),
  drill('bend-3-fundo', 'bends-fundos', 'Os três degraus do furo 3', 'Cada degrau tem um ponto da língua.', "-3*600 -3'*500 -3''*500 -3'''*500 -3*600"),
  drill('bend-1', 'bends-fundos', 'O bend do furo 1', 'Língua bem baixa e recuada.', "-1*600 -1'*500 -1*600 -1'*700"),
  drill('bend-afinado', 'precisao', 'Parar no ponto exato', 'Só vale com até um quinto de semitom de diferença.', "-4'*700 -6'*700 -3'*700 -2''*700 -3''*700", 20),
  drill('bend-ataque', 'precisao', 'Já nascer dobrada', 'Forme a boca antes de puxar o ar.', "4 -4' 4 -4' -3 -3'' -3 -3''", 30),
  drill('vibrato', 'garganta', 'Vibrato em notas longas', 'Um "ha ha ha" sem voz, de leve.', '-4*3000 -3*3000 -2*3000 4*3000 -4*3500'),
  drill('lingua-simples', 'lingua', 'Melodia pelo canto da boca', 'A língua tapa os furos da esquerda.', '4 -4 5 -5 6 -5 5 -4 4 5 6 7'),
  drill('acorde-sopro', 'acordes', 'Três furos juntos', 'Boca larga e relaxada, como quem diz "ó".', '1+2+3*900 2+3+4*900 4+5+6*900 1+2+3*900'),
  drill('acorde-troca', 'acordes', 'Soprar e aspirar o acorde', 'A gaita fica parada. Só o ar muda de lado.', '1+2+3 -1+-2+-3 1+2+3 -1+-2+-3 4+5+6 -4+-5+-6 4+5+6'),
  drill('acorde-trem', 'acordes', 'O trem', 'Devagar primeiro: aspira, aspira, sopra, sopra.', '-1+-2+-3 -1+-2+-3 1+2+3 1+2+3 -1+-2+-3 -1+-2+-3 1+2+3 1+2+3'),
  drill('oitava-sopro', 'oitavas', 'Oitavas sopradas', 'Boca em quatro furos, língua nos dois do meio.', '4*1200 5*1200 6*1200 7*1200 4*1500'),
  drill('bend-9', 'bends-soprados', 'Bends no 8 e no 9', 'Comece no 8, que é o mais fácil dos três.', "8*600 8'*450 8*600 9*600 9'*450 9*600"),
  drill('bend-10', 'bends-soprados', 'Descer no furo 10', 'Boca pequena e língua para a frente.', "10*600 10'*400 10''*500 10*600 9 8 7"),
  drill('terceira-escala', 'terceira', 'Escala da terceira posição', 'Começa e termina em Ré.', '-4 5 -5 6 -6 -7 7 -8 7 -7 -6 6 -5 5 -4'),
  drill('terceira-frase', 'terceira', 'Frase em Ré menor', 'Descanse no 4 aspirado.', '-4 -5 -6 6 -6 -8 -6 -5 5 -4'),
  drill('overblow-6', 'overblow', 'O primeiro overblow', 'Aspire o 6 com bend, guarde a boca e sopre.', "-6 -6' 6*500 6o*400 6*500 6o*600"),
  drill('overblow-5-4', 'overblow', 'Overblow no 5 e no 4', 'Pouco ar. A palheta aspirada precisa responder.', '6o*400 5*500 5o*400 5*500 4*500 4o*400'),
  ...MORE_HARP_DRILLS,
]

export const HARP_JAMS: Record<string, Jam> = {
  blues12: {
    chords: 'G7 G7 G7 G7 C7 C7 G7 G7 D7 C7 G7 D7', bpm: 84, notes: "-2 -3' 4 -4' -4 -5 6",
    tip: 'Comece com uma frase curta, repita e deixe espaço.',
  },
  menor: { chords: 'Dm Dm G Dm Dm Bb A Dm', bpm: 92, notes: '-4 5 -5 6 -6 7 -8', tip: 'Termine as frases no 4 aspirado.' },
}

const DUMMIES = 'https://www.dummies.com/article/'
const THOMANN = { name: 'Thomann, como tocar gaita', url: 'https://www.thomann.co.uk/onlineexpert_page_harmonicas_how_to_play.html' }
const BEND = { name: 'Dummies, o primeiro bend', url: DUMMIES + 'how-to-play-your-first-bend-on-the-harmonica-146603' }
const BENDING = { name: 'Wikibooks, bends', url: 'https://en.wikibooks.org/wiki/Harmonica/Bending' }
const POSITIONS = { name: 'Wikibooks, posições', url: 'https://en.wikibooks.org/wiki/Harmonica/Positions' }
const BLUES = { name: 'Dummies, blues de 12 compassos', url: DUMMIES + 'play-the-12-bar-blues-on-the-harmonica-with-second-position-146616' }
const TONGUE = { name: 'Dummies, bloqueio de língua', url: DUMMIES + 'how-to-form-a-tongue-block-embouchure-on-the-harmonica-146639' }
const TRAIN = { name: 'Learn the Harmonica, ritmo de trem', url: 'https://www.learntheharmonica.com/post/train-rhythms-chugging-harmonica-lesson-tabs' }
const SPLITS = { name: 'Dummies, intervalos com a língua', url: DUMMIES + 'how-to-play-variable-splits-on-the-harmonica-146604' }
const OVER = { name: 'Dummies, primeiros overblows', url: DUMMIES + 'how-to-play-your-first-overblows-on-the-harmonica-146600' }
const VIBRATO = { name: 'Dummies, vibrato', url: DUMMIES + 'academics-the-arts/music/instruments/harmonica/how-to-pulsate-notes-on-the-harmonica-with-vibrato-146630' }
const SINGLE = { name: 'Harmonica.com, notas isoladas', url: 'https://www.harmonica.com/single-notes/' }
const HOLD = { name: 'Wikibooks, como segurar', url: 'https://en.wikibooks.org/wiki/Harmonica/Basic_Holding_and_Playing_a_Harmonica' }
const DRAW2 = { name: 'Harp Surgery, o 2 aspirado', url: 'https://www.harpsurgery.com/?p=19' }

export const HARP: Course = {
  levels: [
    { level: 0, name: 'Primeiro contato', text: 'Segurar, respirar e ler a tablatura' },
    { level: 1, name: 'Nota limpa', text: 'Um furo por vez, soprando e aspirando' },
    { level: 2, name: 'Melodias e expressão', text: 'Ritmo, articulação, a gaita inteira e as mãos' },
    { level: 3, name: 'Blues e segunda posição', text: 'Primeiros bends e o blues de 12 compassos' },
    { level: 4, name: 'Controle do som', text: 'Bends afinados, vibrato, língua e oitavas' },
    { level: 5, name: 'Linguagem própria', text: 'Agudos dobrados, terceira posição, improviso e overblow' },
  ],
  lessons: byLevel([
  {
    id: 'segurar', instrument: 'gaita', level: 0, title: 'Segurar e respirar', goal: 'Ficar confortável com a gaita na mão',
    cards: [
      { title: 'O furo 1 fica à esquerda', text: 'Segure com a mão esquerda, entre o polegar e o indicador. Os números ficam para cima, virados para você.' },
      { title: 'A mão direita fecha a concha', text: 'Encoste a mão direita atrás da gaita, formando uma concha com a esquerda. Ela deixa o som mais cheio.' },
      { title: 'O ar vem da barriga', text: 'Respire fundo e sinta a barriga crescer, com os ombros parados. A gaita pede pouco ar: pense em respirar através dela.' },
    ],
    checklist: ['Os ombros estão soltos', 'O furo 1 está à esquerda', 'A barriga cresce quando o ar entra'],
    exercise: { kind: 'breath' }, source: HOLD, video: 'como segurar a gaita diatônica iniciante',
  },
  {
    id: 'ler', instrument: 'gaita', level: 0, title: 'Ler a tablatura', goal: 'Saber o que cada número pede',
    cards: [
      { title: 'O número é o furo', text: 'Um 4 pede o furo 4. Sem sinal na frente, é para soprar. No app, soprar é sempre laranja.', demo: '4 5 6' },
      { title: 'O sinal de menos pede para aspirar', text: 'Um −4 também é o furo 4, só que puxando o ar. No app, aspirar é sempre azul.', demo: '-4 -5 -6' },
      { title: 'Leia da esquerda para a direita', text: 'Esta é a frase "Oh, when the saints": 4, 5, −5, 6. Veja o furo acender em cada nota.', demo: '4 5 -5 6' },
    ],
    checklist: [], exercise: { kind: 'read' }, source: { name: 'Harp Surgery, Key to Tabs', url: 'https://www.harpsurgery.com/' }, video: 'como ler tablatura de gaita',
  },
  {
    id: 'um-furo', instrument: 'gaita', level: 1, title: 'Um furo por vez', goal: 'Tirar uma nota sozinha, sem o vizinho',
    cards: [
      { title: 'Lábios soltos', text: 'Tensão é o erro mais comum. Umedeça os lábios, relaxe o queixo e coloque a gaita bem dentro da boca, sob o lábio de cima.' },
      { title: 'Abra o lábio de baixo', text: 'O lábio de baixo vira um pouco para fora, e a parte úmida encosta na gaita. Incline a parte de trás dela para cima.' },
      { title: 'Procure o furo 4', text: 'Sopre de leve. Se ouvir duas notas, feche um pouco os cantos da boca, sem apertar. É assim que o 4 soa sozinho.', demo: '4' },
    ],
    checklist: ['Os lábios estão molhados e soltos', 'Não escapa ar pelos cantos da boca', 'Não sai ar pelo nariz'],
    exercise: { kind: 'drill', drill: 'limpa-sopro' }, source: SINGLE, video: 'gaita notas isoladas iniciante bico',
  },
  {
    id: 'longas', instrument: 'gaita', level: 1, title: 'Notas longas', goal: 'Manter o som firme até o fim',
    cards: [
      { title: 'Menos força, mais tempo', text: 'Uma nota longa e suave ensina mais que várias curtas. Solte o ar devagar, como quem embaça um vidro.', demo: '4' },
      { title: 'Pare se ficar tonto', text: 'Respirar demais dá tontura. Se acontecer, descanse e respire normalmente antes de continuar.' },
    ],
    checklist: ['O volume não treme', 'Os ombros continuam soltos'],
    exercise: { kind: 'drill', drill: 'longas-sopro' }, source: SINGLE, video: 'gaita iniciante respiração notas longas',
  },
  {
    id: 'aspirar', instrument: 'gaita', level: 1, title: 'Aspirar sem dobrar', goal: 'Puxar o ar com a nota afinada',
    cards: [
      { title: 'Por que a nota cai', text: 'Quando a língua sobe ou você puxa com força, a nota desce. É a mesma técnica do bend, só que sem querer.' },
      { title: 'Boceje para dentro', text: 'Deixe a língua baixa e a garganta aberta, como no começo de um bocejo. O ar entra leve e a nota sobe para o lugar.', demo: '-4 -5' },
      { title: 'A afinação aparece na tela', text: 'Se o app avisar que saiu mais grave, alivie a força antes de mexer na boca.', demo: '-4' },
    ],
    checklist: ['A língua está baixa', 'O ar entra sem força', 'A garganta está aberta'],
    exercise: { kind: 'drill', drill: 'limpa-ar' }, source: DRAW2, video: 'gaita aspirar sem bend iniciante',
  },
  {
    id: 'andar', instrument: 'gaita', level: 1, title: 'Mudar de furo', goal: 'Andar para o lado e cair no lugar certo',
    cards: [
      { title: 'A gaita anda, a cabeça não', text: 'Deslize a gaita com as mãos. Para notas mais agudas, ela vai para a esquerda.', demo: '4 5 6 5 4' },
      { title: 'Passos pequenos', text: 'De um furo ao outro é menos de um centímetro. Com os lábios úmidos, ela escorrega sem prender.' },
    ],
    checklist: ['A cabeça fica parada', 'Os lábios não desgrudam da gaita'],
    exercise: { kind: 'drill', drill: 'vizinhos-sopro' }, source: SINGLE, video: 'gaita iniciante mudar de furo',
  },
  {
    id: 'trocar', instrument: 'gaita', level: 1, title: 'Soprar e aspirar', goal: 'Trocar a direção sem mexer a boca',
    cards: [
      { title: 'O mesmo furo tem duas notas', text: 'Soprando o 4 sai Dó. Aspirando o 4 sai Ré. A boca fica igual, só o ar muda.', demo: '4 -4 4 -4' },
      { title: 'Respire com a música', text: 'Quem alterna bem quase não precisa parar para respirar: a própria música enche e esvazia o pulmão.', demo: '4 -4 5 -5 6' },
    ],
    checklist: ['A boca não muda de forma na troca'],
    exercise: { kind: 'drill', drill: 'troca' }, source: SINGLE, video: 'gaita soprar e aspirar exercício iniciante',
  },
  {
    id: 'escala', instrument: 'gaita', level: 1, title: 'A escala de Dó', goal: 'Tocar as oito notas em ordem',
    cards: [
      { title: 'Do 4 ao 7', text: 'Aqui moram as notas de quase todas as suas primeiras músicas: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.', demo: '4 -4 5 -5 6 -6 -7 7' },
      { title: 'Cuidado com o furo 7', text: 'Nele a ordem inverte: primeiro aspire para o Si, depois sopre para o Dó.', demo: '-6 -7 7' },
    ],
    checklist: [], exercise: { kind: 'drill', drill: 'escala-sobe' }, source: SINGLE, video: 'escala de dó na gaita diatônica',
  },
  {
    id: 'dois-aspirado', instrument: 'gaita', level: 1, title: 'O furo 2 aspirado', goal: 'Vencer a nota mais teimosa da gaita',
    cards: [
      { title: 'Não é defeito da gaita', text: 'O 2 aspirado costuma sair abafado ou grave no começo. A palheta é comprida e reage a qualquer excesso de ar.' },
      { title: 'O atalho é o furo 3', text: 'O 3 soprado é a mesma nota. Toque o 3 limpo, guarde a forma da boca, vá ao 2 e puxe o ar de leve.', demo: '3 -2 3 -2' },
    ],
    checklist: ['A boca do 2 é igual à do 3', 'O ar entra de leve'],
    exercise: { kind: 'drill', drill: 'furo-2' }, source: DRAW2, video: 'gaita furo 2 aspirado iniciante',
  },
  {
    id: 'no-tempo', instrument: 'gaita', level: 2, title: 'Tocar no tempo', goal: 'Sentir a batida antes de soprar',
    cards: [
      { title: 'A batida é o chão', text: 'O metrônomo marca passos iguais. O primeiro de cada compasso soa mais forte. Bata o pé junto antes de tocar.' },
      { title: 'Notas longas também contam', text: 'Uma nota de dois tempos ocupa dois passos. Segure até a próxima batida e só então mude.', demo: '4 5 -5 6' },
    ],
    checklist: ['O pé acompanha o metrônomo'],
    exercise: { kind: 'tap', song: 'saints' }, source: THOMANN, video: 'gaita ritmo metrônomo iniciante',
  },
  {
    id: 'articular', instrument: 'gaita', level: 2, title: 'Separar as notas', goal: 'Repetir a mesma nota com clareza',
    cards: [
      { title: 'A língua dá o começo', text: 'Diga "tu" ou "du" sem usar a voz. A ponta da língua corta o ar por um instante, e a nota nasce nítida.', demo: '4 4 4' },
      { title: 'O ar não para', text: 'O sopro continua o mesmo por trás da língua. Se você soltar o ar a cada nota, o som fica picado e cansa.' },
    ],
    checklist: ['A língua toca de leve atrás dos dentes', 'O ar é contínuo'],
    exercise: { kind: 'drill', drill: 'repetidas' }, source: SOURCE.harpTongue, video: 'gaita articulação língua tu du',
  },
  {
    id: 'saltar', instrument: 'gaita', level: 2, title: 'Saltar furos', goal: 'Pular do 4 para o 6 sem escorregar no 5',
    cards: [
      { title: 'Meça a distância', text: 'Toque 4, 5, 6 e sinta quanto a gaita andou. Depois faça o mesmo caminho em silêncio e toque só as pontas.', demo: '4 5 6 4 6' },
      { title: 'Corte o ar no meio', text: 'Uma pausa mínima de ar durante o salto impede que o furo do caminho apareça.', demo: '4 6 5 7' },
    ],
    checklist: ['A cabeça continua parada'],
    exercise: { kind: 'drill', drill: 'salto-um' }, source: SINGLE, video: 'gaita saltos entre furos exercício',
  },
  {
    id: 'agudas', instrument: 'gaita', level: 2, title: 'Os furos agudos', goal: 'Tocar do 7 ao 10 com som limpo',
    cards: [
      { title: 'A ordem inverte', text: 'Do 7 em diante, a nota aspirada é mais grave que a soprada do mesmo furo. A escala segue: 7, −8, 8, −9, 9, −10, 10.', demo: '7 -8 8 -9 9 -10 10' },
      { title: 'Pouco ar e boca pequena', text: 'As palhetas agudas são curtinhas. Força demais trava a nota ou faz apitar.', demo: '7 8 9' },
    ],
    checklist: ['O sopro ficou mais leve que nos graves'],
    exercise: { kind: 'drill', drill: 'agudos-escala' }, source: SINGLE, video: 'gaita diatônica furos agudos 7 a 10',
  },
  {
    id: 'graves-1-3', instrument: 'gaita', level: 2, title: 'Os furos graves', goal: 'Tirar som cheio do 1 ao 3',
    cards: [
      { title: 'Espaço por dentro', text: 'Solte a mandíbula e deixe a garganta aberta. Notas graves pedem espaço, não força.', demo: '3 2 1' },
      { title: 'Faltam duas notas aqui', text: 'Entre o 1 e o 4 não existem o Fá e o Lá sem bend. Por isso as primeiras melodias ficam do 4 em diante.', demo: '1 -1 2 3 -3 4' },
    ],
    checklist: ['A mandíbula está solta'],
    exercise: { kind: 'drill', drill: 'graves-escala' }, source: DRAW2, video: 'gaita furos graves 1 2 3 som limpo',
  },
  {
    id: 'acordes-trem', instrument: 'gaita', level: 2, title: 'Acordes e o trem', goal: 'Tocar três furos juntos e marcar um ritmo',
    cards: [
      { title: 'Agora pode juntar', text: 'Abra a boca até cobrir os furos 1, 2 e 3. Soprando, a gaita em Dó dá o acorde de Dó. Aspirando nos mesmos furos, dá Sol.', demo: '1+2+3 -1+-2+-3' },
      { title: 'O trem', text: 'Aspire duas vezes e sopre duas vezes, sem parar o ar entre elas. Comece bem devagar e deixe o trem ganhar velocidade.', demo: '-1+-2+-3 -1+-2+-3 1+2+3 1+2+3' },
      { title: 'O app confere o acorde', text: 'O microfone diz se faltou um furo ou se entrou outro. Uma nota que só repete outra mais aguda, como o 4 junto do 1, ele não separa.' },
    ],
    checklist: ['Os lábios estão relaxados', 'Os três furos têm a mesma força', 'O ar não falta no meio'],
    exercise: { kind: 'drill', drill: 'acorde-troca' }, source: TRAIN, video: 'gaita ritmo de trem acordes iniciante',
  },
  {
    id: 'vibrato-maos', instrument: 'gaita', level: 2, title: 'Vibrato de mãos', goal: 'Dar movimento às notas longas',
    cards: [
      { title: 'Feche bem a concha', text: 'A mão esquerda segura. A direita cobre a parte de trás, com os calcanhares das mãos juntos, até o som ficar abafado.' },
      { title: 'Abra como uma porta', text: 'Mantenha os pulsos encostados e balance só os dedos da mão direita. Devagar vira "uá, uá". Mais rápido, um tremor.', demo: '4 5 6' },
      { title: 'O app mede as ondas', text: 'Segure o 4 e balance a mão. A fita mostra cada onda, a velocidade e se elas saem iguais.' },
    ],
    checklist: ['Fechado, o som fica abafado', 'Aberto, o som fica brilhante', 'O balanço é regular'],
    exercise: { kind: 'drill', drill: 'concha' }, source: THOMANN, video: 'gaita vibrato de mãos wah wah',
  },
  {
    id: 'outras-gaitas', instrument: 'gaita', level: 2, title: 'As outras gaitas do kit', goal: 'Entender para que serve cada tom',
    cards: [
      { title: 'Mesma tablatura, outro tom', text: 'Os furos funcionam igual em todas. A mesma tablatura na gaita em Sol soa mais grave, e na em Fá, mais aguda.', demo: '4 5 6' },
      { title: 'Escolha pelo cantor', text: 'O tom certo é o que combina com a voz ou com o violão. Na primeira posição, a letra da gaita é o tom da música.' },
      { title: 'Adapte o sopro', text: 'Gaitas graves, como a em Sol, pedem ar lento. Agudas, como a em Fá, pedem ar leve. Troque de gaita em Ajustes e repita uma música.' },
    ],
    checklist: [], exercise: { kind: 'song', song: 'saints' }, source: POSITIONS, video: 'gaita diatônica qual tom usar',
  },
  {
    id: 'segunda-posicao', instrument: 'gaita', level: 3, title: 'Segunda posição', goal: 'Tocar em Sol usando a gaita em Dó',
    cards: [
      { title: 'Mude a nota de casa', text: 'Em vez de começar no 4 soprado, comece no 2 aspirado. A gaita em Dó passa a tocar em Sol, e o som ganha cara de blues.', demo: '-2 -3 4 -4 5 -5 6' },
      { title: 'Por que combina com blues', text: 'As notas importantes ficam aspiradas, e são elas que aceitam bend. O Fá no 5 aspirado dá o tempero.', demo: '-2 -3 -4 -5' },
      { title: 'Conte cinco para achar a gaita', text: 'Para tocar em Mi, pegue a gaita em Lá. Para Ré, a em Sol. Conte: Lá, Si, Dó, Ré, Mi.' },
    ],
    checklist: [], exercise: { kind: 'drill', drill: 'segunda-escala' }, source: POSITIONS, video: 'gaita segunda posição cross harp',
  },
  {
    id: 'primeiro-bend', instrument: 'gaita', level: 3, title: 'O primeiro bend', goal: 'Descer meio tom no furo 4',
    cards: [
      { title: 'A nota desce pela língua', text: 'Aspire o 4 limpo. Sem mudar os lábios, puxe a língua um pouco para trás e para cima, como quem passa de "i" para "u".', demo: "-4 -4' -4" },
      { title: 'Procure o ponto de sucção', text: 'Em algum lugar entre a língua e o céu da boca o ar encontra resistência. Mova esse ponto devagar até a nota cair.', demo: "-4 -4'" },
      { title: 'Força não ajuda', text: 'Puxar mais ar cansa a palheta e pode estragá-la. Leva dias ou semanas para sair. Pare quando a boca cansar.' },
    ],
    checklist: ['Os lábios não mudaram', 'O ar continua leve', 'Não sai ar pelo nariz'],
    exercise: { kind: 'drill', drill: 'bend-4' }, source: BEND, video: 'primeiro bend gaita furo 4 aspirado',
  },
  {
    id: 'bend-6-3', instrument: 'gaita', level: 3, title: 'Bends no 6 e no 3', goal: 'Levar o movimento para outros furos',
    cards: [
      { title: 'Agudo é menor', text: 'No 6, a língua se move pouco e mais à frente. É o mesmo gesto do 4, reduzido.', demo: "-6 -6' -6" },
      { title: 'Grave é maior', text: 'No 3, o ponto fica mais atrás. Por enquanto pare no primeiro meio tom, que é a nota do blues.', demo: "-3 -3' -3" },
    ],
    checklist: ['A nota volta limpa depois do bend'],
    exercise: { kind: 'drill', drill: 'bend-6' }, source: BENDING, video: 'gaita bend furo 6 e furo 3',
  },
  {
    id: 'escala-de-blues', instrument: 'gaita', level: 3, title: 'A escala de blues', goal: 'Conhecer as seis notas do estilo',
    cards: [
      { title: 'Seis notas bastam', text: 'Quase todo riff que você já ouviu sai daqui.', demo: "-2 -3' 4 -4' -4 -5 6" },
      { title: 'Repita com sentido', text: 'Toque uma frase curta, repita e mude só o final. É assim que o blues conversa.', demo: "-2 -3' 4 -3' -2" },
    ],
    checklist: [], exercise: { kind: 'drill', drill: 'riff' }, source: BLUES, video: 'gaita escala de blues segunda posição',
  },
  {
    id: 'doze-compassos', instrument: 'gaita', level: 3, title: 'O blues de 12 compassos', goal: 'Tocar sobre a base sem se perder',
    cards: [
      { title: 'Três acordes, doze compassos', text: 'São quatro compassos no primeiro acorde, dois no segundo, dois de volta, e quatro para fechar e recomeçar.' },
      { title: 'Uma nota segura por acorde', text: 'No primeiro acorde, descanse no 2 aspirado. No segundo, no 4 soprado. No terceiro, no 4 aspirado.', demo: '-2 4 -4' },
      { title: 'Aqui não tem nota errada', text: 'A base toca e você experimenta. O app mostra o acorde e não dá nota. Use fone, se puder.' },
    ],
    checklist: [], exercise: { kind: 'jam', jam: 'blues12' }, source: BLUES, video: 'gaita blues 12 compassos iniciante',
  },
  {
    id: 'bends-graves', instrument: 'gaita', level: 4, title: 'Bends no 2 e no 3', goal: 'Achar todos os degraus graves',
    cards: [
      { title: 'Dois degraus no 2', text: 'O 2 aspirado desce de Sol para Fá sustenido e depois Fá. Pare em cada um antes de seguir.', demo: "-2 -2' -2''" },
      { title: 'Três degraus no 3', text: 'O 3 é o mais rico: Si, Si bemol, Lá e Lá bemol. O Lá é o mais usado em melodias.', demo: "-3 -3' -3'' -3'''" },
      { title: 'As notas que faltavam', text: 'Com o Fá no 2 e o Lá no 3, a escala grave fica completa.', demo: "1 -1 2 -2'' -2 -3'' -3 4" },
    ],
    checklist: ['A garganta continua aberta no grave'],
    exercise: { kind: 'drill', drill: 'bend-3-fundo' }, source: BENDING, video: 'gaita bend furo 3 três notas',
  },
  {
    id: 'afinar-bends', instrument: 'gaita', level: 4, title: 'Afinar os bends', goal: 'Parar na nota, nem antes nem depois',
    cards: [
      { title: 'Cante antes', text: 'Ouça a nota, cante por dentro e só então dobre. O ouvido guia a língua.', demo: "-4' -3''" },
      { title: 'O app fica mais exigente', text: 'Neste exercício, a nota só vale quando está quase no centro. O aviso diz se ela está alta ou baixa.' },
    ],
    checklist: [], exercise: { kind: 'drill', drill: 'bend-afinado' }, source: BENDING, video: 'gaita afinar bends exercício',
  },
  {
    id: 'vibrato-garganta', instrument: 'gaita', level: 4, title: 'Vibrato de garganta', goal: 'Ondular a nota só com o ar',
    cards: [
      { title: 'Um "ha" sem voz', text: 'Sustente uma nota aspirada e faça pequenas interrupções na garganta, como uma risada em silêncio.', demo: '-4' },
      { title: 'Comece lento', text: 'Quatro pulsos por segundo já soam bem. Primeiro regular, depois rápido.' },
    ],
    checklist: ['Os lábios não se mexem', 'Os pulsos são iguais', 'A garganta não dói'],
    exercise: { kind: 'drill', drill: 'vibrato' }, source: VIBRATO, video: 'gaita vibrato de garganta',
  },
  {
    id: 'bloqueio', instrument: 'gaita', level: 4, title: 'Bloqueio de língua', goal: 'Tocar uma nota tapando as outras',
    cards: [
      { title: 'Abra quatro furos', text: 'Coloque a boca sobre os furos de 1 a 4. Encoste a ponta da língua nos três da esquerda. Só o 4 soa, pelo canto direito.', demo: '4' },
      { title: 'Tire e ponha a língua', text: 'Ao levantar a língua, o acorde inteiro aparece. É assim que a gaita se acompanha sozinha.' },
    ],
    checklist: ['A ponta da língua está larga e solta', 'A nota sai só pelo canto da boca'],
    exercise: { kind: 'drill', drill: 'lingua-simples' }, source: TONGUE, video: 'gaita tongue blocking bloqueio de língua',
  },
  {
    id: 'oitavas-lingua', instrument: 'gaita', level: 4, title: 'Oitavas', goal: 'Tocar a mesma nota em duas alturas',
    cards: [
      { title: 'Um canto de cada lado', text: 'Com a boca em quatro furos, deixe a língua só nos dois do meio. O 1 e o 4 soam juntos, e são o mesmo Dó.', demo: '1 4' },
      { title: 'O som engorda', text: 'Use em finais de frase. Soprando, a abertura de quatro furos funciona em toda a gaita. Aspirando, ela muda do 3 em diante.' },
      { title: 'O que o app ouve', text: 'O microfone confere só uma das duas notas. Se a outra faltar, seu ouvido percebe primeiro.' },
    ],
    checklist: ['As duas notas soam com a mesma força'],
    exercise: { kind: 'drill', drill: 'oitava-sopro' }, source: SPLITS, video: 'gaita oitavas tongue blocking',
  },
  {
    id: 'agudos-dobrados', instrument: 'gaita', level: 5, title: 'Bends soprados', goal: 'Dobrar os furos 8, 9 e 10',
    cards: [
      { title: 'Agora é soprando', text: 'Do 8 ao 10, a nota soprada é a mais aguda, então é ela que desce. A língua vai para a frente, e o espaço na boca fica mínimo.', demo: "8 8' 8" },
      { title: 'Prefira uma gaita grave', text: 'Na gaita em Sol ou em Lá é bem mais fácil. Nas agudas, como a em Fá, quase não há espaço.', demo: "10 10' 10''" },
    ],
    checklist: ['As bochechas não incham'],
    exercise: { kind: 'drill', drill: 'bend-9' }, source: BENDING, video: 'gaita blow bend furos 8 9 10',
  },
  {
    id: 'terceira-posicao', instrument: 'gaita', level: 5, title: 'Terceira posição', goal: 'Tocar em Ré menor na gaita em Dó',
    cards: [
      { title: 'A casa é o 4 aspirado', text: 'O clima muda: a música soa menor e misteriosa.', demo: '-4 5 -5 6 -6 -7 7 -8' },
      { title: 'Do 4 ao 8, sem bend', text: 'A escala inteira está pronta nessa região. Descanse nas aspiradas 4, 5, 6 e 8.', demo: '-4 -5 -6 -8' },
    ],
    checklist: [], exercise: { kind: 'drill', drill: 'terceira-escala' }, source: POSITIONS, video: 'gaita terceira posição menor',
  },
  {
    id: 'improvisar', instrument: 'gaita', level: 5, title: 'Improvisar', goal: 'Contar uma história com poucas notas',
    cards: [
      { title: 'Três notas e silêncio', text: 'Escolha só três notas para a primeira volta. O espaço entre as frases é parte da música.', demo: '-4 -5 -6' },
      { title: 'Pergunta e resposta', text: 'Uma frase sobe e fica no ar. A seguinte desce e termina na nota de casa.', demo: '-4 -5 -6 6 -5 -4' },
    ],
    checklist: [], exercise: { kind: 'jam', jam: 'menor' }, source: BLUES, video: 'gaita improvisação pergunta e resposta',
  },
  {
    id: 'overblows', instrument: 'gaita', level: 5, title: 'Overblow', goal: 'Tirar a nota escondida do furo 6',
    cards: [
      { title: 'Uma nota acima das duas', text: 'Com a boca do bend, só que soprando, a palheta soprada para e a aspirada fala mais aguda. No 6 sai um Si bemol.', demo: '6 6o' },
      { title: 'Prepare com os agudos', text: 'Faça o bend soprado no 8, repita o gesto no 7 e leve a mesma boca ao 6.', demo: "8 8' 6o" },
      { title: 'Depende da gaita', text: 'Muitas gaitas de fábrica só fazem overblow depois de um ajuste nas palhetas. Se não sair, pode não ser você.' },
    ],
    checklist: ['O ar é firme, mas não forte'],
    exercise: { kind: 'drill', drill: 'overblow-6' }, source: OVER, video: 'gaita overblow furo 6 iniciante',
  },
    ...MORE_HARP,
  ]),
}
