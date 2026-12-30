import type { InstrumentId } from '../../music/instrument.ts'
import { lessons, type LessonRow } from '../mais/make.ts'
import { SOURCE as S } from '../mais/fontes.ts'
import type { Drill, Lesson, Theme } from '../types.ts'

/** Os cinco primeiros graus na posição mais fácil de cada instrumento. O que está em prova aqui é o relógio, não a nota. */
const DEGREES: Record<InstrumentId, string[]> = {
  gaita: ['4', '-4', '5', '-5', '6'],
  flauta: ['G5', 'A5', 'B5', 'C6', 'D6'],
  escaleta: ['C4@1', 'D4@2', 'E4@3', 'F4@4', 'G4@5'],
}
const KEY: Record<InstrumentId, string> = { gaita: 'C', flauta: 'G', escaleta: 'C' }
const PREFIX: Record<InstrumentId, string> = { gaita: 'tg', flauta: 'tf', escaleta: 'te' }
/** Como cada instrumento separa duas notas iguais. */
const TOUCH: Record<InstrumentId, string> = {
  gaita: 'Separe com a língua, sem parar o ar: “tu, tu”.',
  flauta: 'Separe com a língua, sem parar o ar: “du, du”.',
  escaleta: 'Deixe o ar correndo e solte a tecla antes de tocar de novo.',
}
const STOP: Record<InstrumentId, string> = {
  gaita: 'Pare o ar, e não a boca: ela continua no furo, pronta para a próxima.',
  flauta: 'Encoste a língua como em “dud” e o som para na hora.',
  escaleta: 'Levante o dedo na batida do silêncio. A mão já vai para a próxima tecla.',
}

const split = (melody: string) => melody.replaceAll('|', ' ').trim().split(/\s+/).map((t) => t.split(':') as [string, string])
/** "1:1.5 r:.5": grau e duração em tempos. */
const notesOf = (inst: InstrumentId, melody: string) => split(melody).flatMap(([d]) => (d === 'r' ? [] : DEGREES[inst][Number(d) - 1]!)).join(' ')
const beatsOf = (melody: string) => split(melody).map(([d, b]) => (d === 'r' ? `r${b}` : b)).join(' ')
/** O mesmo texto como demonstração: uma batida são 600 ms. */
const demoOf = (inst: InstrumentId, melody: string) => split(melody).map(([d, b]) => `${d === 'r' ? 'z' : DEGREES[inst][Number(d) - 1]!}*${Math.round(Number(b) * 600)}`).join(' ')

interface Piece { id: string; title: string; tip: string; melody: string; six?: boolean }
const PIECES: Piece[] = [
  { id: 'segurar', title: 'Notas que duram', tip: 'Conte em voz baixa até o número escrito e só então troque.',
    melody: '1:4 | 3:2 2:2 | 1:3 2:1 | 3:4 | 4:2 3:2 | 2:1 1:1 2:2 | 3:3 2:1 | 1:3 r:1' },
  { id: 'colcheias', title: 'Duas por batida', tip: 'O número cai no clique, o “e” cai no meio.',
    melody: '1:1 2:1 3:.5 2:.5 1:1 | 3:.5 4:.5 5:1 3:.5 2:.5 1:1 | 5:1 4:.5 3:.5 2:.5 3:.5 4:1 | 3:.5 2:.5 1:1 2:1 r:1 | 1:.5 1:.5 2:.5 2:.5 3:1 2:1 | 4:.5 3:.5 2:1 1:1 r:1' },
  { id: 'pausas', title: 'Som e silêncio', tip: 'Conte também os tempos vazios.',
    melody: '1:1 r:1 3:1 r:1 | 5:1 3:1 r:1 1:1 | r:1 2:1 3:1 4:1 | 3:2 r:2 | 1:.5 2:.5 r:1 3:.5 4:.5 r:1 | r:1 5:1 r:1 4:1 | 3:1 2:1 1:1 r:1' },
  { id: 'pontuada', title: 'Longa e curta', tip: 'A longa atravessa a batida seguinte. A curta entra no “e” dela.',
    melody: '1:1.5 2:.5 3:1 2:1 | 3:1.5 4:.5 5:2 | 5:1.5 4:.5 3:1 2:1 | 1:3 r:1 | 3:1 2:1 1:1.5 2:.5 | 3:1.5 2:.5 1:1 r:1' },
  { id: 'quatro', title: 'Quatro por batida', tip: '“Ta-ca-ta-ca” inteiro cabe em um clique.',
    melody: '1:1 1:.25 2:.25 3:.25 2:.25 1:1 r:1 | 3:1 3:.25 4:.25 5:.25 4:.25 3:1 r:1 | 5:.5 4:.5 3:.25 2:.25 3:.25 4:.25 5:1 r:1 | 5:.25 4:.25 3:.25 2:.25 1:1 2:1 r:1' },
  { id: 'fora', title: 'Fora da batida', tip: 'O pé bate sozinho. A nota longa entra no “e” e passa por cima dele.',
    melody: '1:.5 3:1 2:.5 1:1 r:1 | 3:.5 5:1 4:.5 3:1 r:1 | 5:.5 4:1 3:.5 2:.5 3:1 2:.5 | 1:2 r:2 | r:.5 3:1 4:.5 5:1 r:1 | 3:.5 1:1 2:.5 1:1 r:1' },
  { id: 'seis', title: 'Seis por oito', tip: 'Dois cliques por compasso, três partes em cada um.', six: true,
    melody: '1:.5 2:.5 3:.5 5:1.5 | 3:1 2:.5 1:1.5 | 3:.5 4:.5 5:.5 3:1 4:.5 | 3:2 r:1 | 5:1 4:.5 3:1 2:.5 | 1:.5 2:.5 3:.5 2:1.5 | 3:1 2:.5 1:1 2:.5 | 1:1.5 r:1.5' },
  { id: 'mistura', title: 'Tudo junto', tip: 'Se perder uma nota, deixe passar e entre na próxima batida um.',
    melody: '1:1.5 2:.5 3:1 2:1 | 3:.5 4:.5 5:1 r:1 5:1 | 4:.5 3:1 2:.5 3:2 | 1:3 r:1 | 3:.5 5:1 4:.5 3:.5 2:.5 1:1 | 2:1.5 3:.5 4:1 r:1 | 3:.5 2:.5 3:.25 4:.25 3:.25 2:.25 3:2 | 1:3 r:1' },
]

const drillId = (inst: InstrumentId, id: string) => `${PREFIX[inst]}-r-${id}`
export const RHYTHM_DRILLS = (inst: InstrumentId): Drill[] => PIECES.map((p) => ({
  id: drillId(inst, p.id), skill: 'ritmo', title: p.title, tip: p.tip, notes: notesOf(inst, p.melody),
  rhythm: { beats: beatsOf(p.melody), bar: p.six ? 3 : 4, ...(p.six ? { pulse: 1.5 } : {}) },
}))

export const RHYTHM_LESSONS = (inst: InstrumentId): Lesson[] => {
  const four = `4/4 ${KEY[inst]}`
  const show = (melody: string, staff = four): [string, string] => [demoOf(inst, melody), staff]
  const at = (id: string) => `${PREFIX[inst]}-r-${id}-li`
  const drill = (id: string) => `drill:${drillId(inst, id)}`
  const rows: LessonRow[] = [
    [1, at('segurar'), 'Segurar até o fim', 'Dar a cada nota o tamanho dela', [
      ['A nota tem tamanho', 'Entrar na hora é metade do ritmo. A outra metade é durar: quatro tempos são quatro cliques inteiros.', ...show('1:4')],
      ['Conte por dentro', '“Um, dois, três, quatro.” Troque de nota no próximo número, e não quando ele parecer perto.', ...show('3:2 2:2 1:3 r:1')],
      ['Guarde ar para o fim', 'Comece com metade do sopro. Quem gasta tudo no ataque solta a nota antes da hora.'],
    ], drill('segurar'), S.value, 'duração das notas semibreve mínima semínima como contar'],
    [1, at('colcheias'), 'Um e, dois e', 'Dividir a batida em duas partes iguais', [
      ['A colcheia', 'Duas colcheias ocupam uma batida. Na pauta, elas vêm ligadas por uma barra.', ...show('1:1 1:.5 1:.5 1:1 1:.5 1:.5')],
      ['Conte com “e”', 'Diga “um e dois e três e quatro e”. O número cai no clique, o “e” cai bem no meio.', ...show('1:.5 2:.5 3:.5 2:.5 1:1 r:1')],
      ['Duas iguais', TOUCH[inst], ...show('3:.5 3:.5 2:.5 2:.5 1:2')],
    ], drill('colcheias'), S.counting, 'colcheias como contar 1 e 2 e metrônomo'],
    [1, at('pausas'), 'O silêncio também conta', 'Parar na hora e voltar na hora', [
      ['Pausa é tempo', 'Cada figura tem uma pausa do mesmo tamanho. Durante ela, a contagem continua.', ...show('1:1 r:1 3:1 r:1')],
      ['Corte limpo', STOP[inst], ...show('5:1 3:1 r:1 1:1')],
      ['Entre depois do vazio', 'Quando a batida um é silêncio, diga o número e toque no próximo.', ...show('r:1 2:1 3:1 4:1')],
    ], drill('pausas'), S.rest, 'pausas na música como contar silêncio'],
    [2, at('pontuada'), 'Uma longa e uma curta', 'Tocar a semínima pontuada com a colcheia', [
      ['Mais metade', 'O ponto soma metade da nota. A semínima vale um tempo; com o ponto, vale um e meio.', ...show('1:1.5 2:.5 3:2')],
      ['Onde entra a curta', 'Conte “um e dois e”. A longa ocupa “um e dois”, a curta entra no último “e”.', ...show('3:1.5 4:.5 5:1.5 4:.5')],
      ['Você já ouviu', 'É o balanço do fim da primeira frase da Ode à Alegria. A curta corre para a próxima nota.'],
    ], drill('pontuada'), S.dotted, 'semínima pontuada e colcheia como tocar'],
    [2, at('quatro'), 'Ta-ca-ta-ca', 'Encaixar quatro notas em um clique', [
      ['A semicolcheia', 'Quatro delas ocupam uma batida. Na pauta, são duas barras em vez de uma.', ...show('1:1 1:.25 2:.25 3:.25 2:.25 1:2')],
      ['Fale antes', 'Repita “ta-ca-ta-ca” com o metrônomo até caber sem pressa. Depois passe para o instrumento.'],
      ['Menos força', 'Nota rápida pede gesto pequeno. Se embolar, volte um degrau no andamento.', ...show('5:.25 4:.25 3:.25 2:.25 1:1 r:2')],
    ], drill('quatro'), S.counting, 'semicolcheias como contar exercício'],
    [2, at('fora'), 'Entre um passo e outro', 'Tocar a síncope sem o pé tropeçar', [
      ['O acento muda de lugar', 'Na síncope, o peso cai onde ninguém espera: no “e”, e não no número.', ...show('1:.5 3:1 2:.5 1:2')],
      ['Curta, longa, curta', 'A longa começa no “e” do um e passa por cima do dois. O pé bate o dois sozinho.', ...show('3:.5 5:1 4:.5 3:1 r:1')],
      ['Primeiro com a mão', 'Bata o pé no clique e a palma nas notas. Quando os dois se separarem, toque.'],
    ], drill('fora'), S.syncopation, 'síncope colcheia semínima colcheia como tocar'],
    [3, at('seis'), 'O balanço de seis', 'Sentir duas batidas com três partes', [
      ['Seis em dois grupos', 'Em 6/8 cabem seis colcheias, em dois grupos de três. O pé bate só no um e no quatro.', ...show('1:.5 2:.5 3:.5 5:1.5', `6/8 ${KEY[inst]}`)],
      ['Longa e curta', 'Uma de dois e uma de um: “um, dois, três” vira “tuum, ta”. Muita jiga anda assim.', ...show('3:1 2:.5 1:1.5', `6/8 ${KEY[inst]}`)],
      ['Não é valsa', 'A valsa tem três passos por compasso. Aqui são dois, e cada um balança.'],
    ], drill('seis'), S.compound, 'compasso 6/8 como contar'],
    [3, at('mistura'), 'Ler o ritmo inteiro', 'Trocar de figura sem perder o clique', [
      ['Olhe um tempo à frente', 'Enquanto uma nota soa, o olho já está na próxima batida.', ...show('1:1.5 2:.5 3:1 2:1')],
      ['Errou? Siga', 'A música não volta. Conte por dentro e entre na próxima batida um.', ...show('3:.5 5:1 4:.5 3:.5 2:.5 1:1')],
    ], drill('mistura'), S.counting, 'leitura rítmica exercícios para iniciantes'],
  ]
  return lessons(inst, rows)
}

const ART: Record<InstrumentId, string> = { gaita: 'bretas-dancando', flauta: 'camargo-dancando', escaleta: 'baile-bellevue' }
export const RHYTHM_THEME = (inst: InstrumentId): Theme => ({
  id: `${PREFIX[inst]}-ritmo`, instrument: inst, name: 'Ritmo de verdade', level: 1, art: ART[inst],
  text: 'Da nota que dura até a síncope e o 6/8, sempre com o metrônomo.',
  lessons: PIECES.map((p) => `${PREFIX[inst]}-r-${p.id}-li`),
  able: ['Segurar cada nota pelo tempo certo', 'Dividir a batida em duas e em quatro', 'Tocar pausas, ponto e síncope', 'Balançar em 6/8'],
  songs: ['ode', 'lele', 'washer'],
})
