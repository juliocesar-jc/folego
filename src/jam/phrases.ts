import type { BandStyle } from '../audio/band.ts'
import type { Instrument, Play } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { homeOf } from './climas.ts'
import { playable } from './field.ts'

export type Flavour = 'cinco' | 'blues'

/** De onde saem as frases: um tom, uma casa e as notas que a mão já alcança. */
export interface Ground {
  flavour: Flavour
  tonic: number
  key: string
  /** Acorde da base, escrito em Dó. */
  chord: string
  style: BandStyle
  bpm: number
  /** Do grave ao agudo, sem repetir altura. */
  pool: Play[]
  /** Posição da nota de repouso em `pool`. */
  home: number
  /** Semitons acima do tom em que uma frase pode descansar. */
  rests: number[]
  /** Semitons acima do tom que dão o tempero do blues. */
  blue: number[]
}

const mod = (n: number) => ((n % 12) + 12) % 12

export function groundOf(inst: Instrument, flavour: Flavour, bends: boolean): Ground {
  const base = inst.id === 'gaita' ? inst.harp.notes[0]!.midi : 0
  const blues = flavour === 'blues'
  // Na flauta, Sol: começa em Si, Lá e Sol, as primeiras notas de todo mundo.
  const tonic = mod(inst.id === 'gaita' ? base + (blues ? 7 : 0) : inst.id === 'flauta' ? (blues ? 4 : 7) : blues ? 9 : 0)
  // Sem bend, a gaita não tem a terça nem a quinta do blues: fica com a terça maior e a sétima, que já soam blues.
  const steps = !blues ? [0, 2, 4, 7, 9] : inst.id !== 'gaita' ? [0, 3, 5, 6, 7, 10] : bends ? [0, 3, 4, 5, 6, 7, 10] : [0, 4, 5, 7, 10]
  const home = homeOf(inst, tonic)
  const [down, up] = [home.midi - 7, home.midi + (inst.id === 'flauta' ? 12 : 14)]
  const seen = new Set<number>()
  const blue = blues ? [3, 6].filter((s) => steps.includes(s)) : []
  const pool = playable(inst, bends && blues)
    .filter((p) => steps.includes(mod(p.midi - tonic)) && p.midi >= down && p.midi <= up)
    // Dos bends, só os dois primeiros que se aprende, no 3 e no 4: são eles que dão o tempero.
    .filter((p) => !p.spot?.bend || (p.spot.bend === 1 && p.midi > home.midi && blue.includes(mod(p.midi - tonic))))
    // A casa do blues é o 2 aspirado, e não o 3 soprado, que é a mesma nota.
    .sort((a, b) => a.midi - b.midi || (blues ? Number(b.tone === 'draw') - Number(a.tone === 'draw') : 0))
    .filter((p) => !seen.has(p.midi) && seen.add(p.midi))
  return {
    flavour, tonic, key: noteName(tonic, inst.id !== 'escaleta').name, chord: blues ? 'C7' : 'C', style: blues ? 'blues' : 'folk', bpm: blues ? 88 : 84, pool,
    home: pool.findIndex((p) => p.midi === home.midi), rests: blues ? [0, 4, 7] : [0, 4, 7], blue,
  }
}

export interface PhraseNote {
  play: Play
  start: number
  beats: number
}

export interface Phrase {
  notes: PhraseNote[]
  bars: number
  /** Notas que acabam de entrar: o salto e o tempero. */
  key: string
}

interface LevelSpec {
  name: string
  bars: number
  /** Durações em semínimas; negativa é pausa. Todas somam quatro e deixam o último tempo para respirar. */
  cells: number[][]
  /** Quantas notas vizinhas a frase usa. */
  span: number
  /** Maior passo, em notas da escala. */
  leap: number
  /** A frase precisa ter um salto ou uma nota de blues. */
  needs?: 'leap' | 'blue'
}

const LONG = [[1, 1, 1, -1], [2, 1, -1], [1, 2, -1]]
const FOUR = [[1, 0.5, 0.5, 1, -1], [0.5, 0.5, 1, 1, -1], [1, 1, 0.5, 0.5, -1]]
const QUICK = [[0.5, 0.5, 0.5, 0.5, 1, -1], [0.5, 0.5, 1, 0.5, 0.5, -1], [1, 0.5, 0.5, 0.5, 0.5, -1]]
const LATE = [[1.5, 0.5, 1, -1], [0.5, 1, 0.5, 1, -1], [-0.5, 0.5, 0.5, 0.5, 1, -1], [0.5, 1, 1, 0.5, -1]]

export const LEVELS: LevelSpec[] = [
  { name: 'Duas ou três notas vizinhas', bars: 1, cells: LONG, span: 3, leap: 1 },
  { name: 'Três e quatro notas', bars: 1, cells: [...LONG, ...FOUR], span: 4, leap: 2 },
  { name: 'Notas rápidas', bars: 1, cells: [...FOUR, ...QUICK], span: 4, leap: 2 },
  { name: 'Saltos', bars: 1, cells: [...LONG, ...FOUR, ...QUICK], span: 6, leap: 4, needs: 'leap' },
  { name: 'Fora do tempo', bars: 1, cells: LATE, span: 5, leap: 2 },
  { name: 'Dois compassos', bars: 2, cells: [...FOUR, ...LONG], span: 5, leap: 2 },
  { name: 'Notas de blues', bars: 1, cells: [...QUICK, ...LATE, ...FOUR], span: 5, leap: 2, needs: 'blue' },
  { name: 'Frases de solo', bars: 2, cells: [...QUICK, ...LATE], span: 6, leap: 3 },
]
export const TOP = LEVELS.length
/** Sem o tempero no instrumento, o nível vira frase mais corrida. */
export const levelName = (level: number, ground: Ground) => (LEVELS[level - 1]!.needs === 'blue' && !ground.blue.length ? 'Frases corridas' : LEVELS[level - 1]!.name)

type Shape = 'sobe' | 'desce' | 'arco' | 'vale'
const SHAPES: Shape[] = ['desce', 'arco', 'sobe', 'vale']

/** Para onde a linha anda na passagem `i` de `n`: +1 sobe, −1 desce. */
function lean(shape: Shape, i: number, n: number): number {
  if (shape === 'sobe') return 1
  if (shape === 'desce') return -1
  const first = i < Math.ceil(n / 2)
  return (shape === 'arco') === first ? 1 : -1
}

const pick = <T>(list: T[], rand: () => number): T => list[Math.floor(rand() * list.length) % list.length]!

/** Um caminho de posições na escala, com contorno, sem repetir demais, voltando por perto depois de um salto. */
function walk(from: number, count: number, spec: LevelSpec, shape: Shape, rand: () => number): number[] {
  const path = [from]
  let last = 0
  for (let i = 1; i < count; i++) {
    let step = lean(shape, i - 1, count - 1) * (rand() < 0.3 ? 1 + Math.floor(rand() * spec.leap) : 1)
    if (Math.abs(last) > 2) step = -Math.sign(last)
    else if (spec.needs === 'leap' && i === 1 + Math.floor(rand() * 2)) step = Math.sign(step) * (3 + Math.floor(rand() * (spec.leap - 2)))
    // De vez em quando a nota se repete: insistir também é música.
    else if (rand() < 0.14 && last !== 0) step = 0
    path.push(path.at(-1)! + step)
    last = step
  }
  return path
}

const onsets = (cell: number[]) => {
  const out: { start: number; beats: number }[] = []
  let at = 0
  for (const d of cell) {
    if (d > 0) out.push({ start: at, beats: d })
    at += Math.abs(d)
  }
  return out
}

/** Uma frase nova do nível. `avoid` é a chave da anterior, para não sair a mesma duas vezes. */
export function makePhrase(ground: Ground, level: number, rand: () => number, avoid = ''): Phrase {
  const spec = LEVELS[level - 1]!
  const { pool, home, tonic } = ground
  const class_ = (i: number) => mod(pool[i]!.midi - tonic)
  const rests = (i: number) => ground.rests.includes(class_(i))
  const blue = (i: number) => ground.blue.includes(class_(i))
  let spare: Phrase | null = null
  for (let tries = 0; tries < 600; tries++) {
    const cell = pick(spec.cells, rand)
    const beat = onsets(cell)
    const n = beat.length
    const shape = pick(SHAPES, rand)
    const start = home + Math.floor(rand() * spec.span) - (shape === 'sobe' ? spec.span - 1 : shape === 'desce' ? 0 : 1)
    const first = walk(start, n, spec, shape, rand)
    let path = first
    let times = beat
    if (spec.bars === 2) {
      // O segundo compasso repete a ideia um pouco mais acima ou abaixo, e muda o fim para descansar.
      const by = pick([-1, 1, -2, 0], rand)
      const again = first.map((p) => p + by)
      again[n - 1] = again[n - 2]! + pick([-1, 1, -2], rand)
      path = [...first, ...again]
      times = [...beat, ...beat.map((b) => ({ ...b, start: b.start + 4 }))]
    }
    const [low, high] = [Math.min(...path), Math.max(...path)]
    if (low < 0 || high >= pool.length || high - low >= spec.span || new Set(path).size < 2) continue
    if (!rests(path.at(-1)!) || path.some((p, i) => i > 0 && Math.abs(p - path[i - 1]!) > spec.leap)) continue
    // As primeiras frases giram em volta da casa, para o ouvido ter onde se apoiar.
    if (level <= 2 && !path.includes(home)) continue
    if (path.some((p, i) => i > 1 && p === path[i - 1] && p === path[i - 2])) continue
    // Nota de blues é tempero: passa e resolve na vizinha.
    if (path.some((p, i) => blue(p) && (i === path.length - 1 || Math.abs(path[i + 1]! - p) > 1))) continue
    const phrase: Phrase = { bars: spec.bars, notes: path.map((p, i) => ({ play: pool[p]!, ...times[i]! })), key: `${cell}/${path}` }
    spare ??= phrase
    if (phrase.key === avoid) continue
    if (spec.needs === 'leap' && !path.some((p, i) => i > 0 && Math.abs(p - path[i - 1]!) >= 3)) continue
    if (spec.needs === 'blue' && ground.blue.length && !path.some(blue)) continue
    // Antes do nível de blues, o tempero ainda não aparece.
    if (level < 7 && path.some(blue)) continue
    return phrase
  }
  // Sem par no sorteio, uma descida até a casa sempre existe.
  return spare ?? { bars: 1, key: 'casa', notes: [home + 1, home].map((p, i) => ({ play: pool[p]!, start: i, beats: 1 + i })) }
}
