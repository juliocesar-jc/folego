import type { PlayNote } from '../music/arrange.ts'
import { SIGNATURE } from '../music/harmonize.ts'
import { playOf, type Instrument, type InstrumentId } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'

export type ReadingLevel = 1 | 2 | 3 | 4 | 5
export const READING_LEVELS: readonly ReadingLevel[] = [1, 2, 3, 4, 5]

/** Quatro compassos: uma pergunta de dois e uma resposta que termina em casa. */
export interface Phrase {
  notes: PlayNote[]
  beats: number
  beatsPerBar: 3 | 4
  /** O tom maior da armadura, de 0 a 11. */
  signature: number
  /** O tom em palavras, para quem ouve a tela. */
  home: string
  level: ReadingLevel
  /** O que está escrito, para reconhecer uma frase repetida. */
  id: string
}

/** O maior salto entre duas notas seguidas, em semitons: grau vizinho, terça, quinta, sexta, oitava. */
export const LEAP: Record<ReadingLevel, number> = { 1: 2, 2: 4, 3: 7, 4: 9, 5: 12 }
export const BPM: Record<ReadingLevel, number> = { 1: 60, 2: 60, 3: 66, 4: 66, 5: 66 }

type Mode = 'maior' | 'menor' | 'mixolídio' | 'dórico'
const STEPS: Record<Mode, number[]> = {
  maior: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 10],
  mixolídio: [0, 2, 4, 5, 7, 9, 10],
  dórico: [0, 2, 3, 5, 7, 9, 10],
}
/** Quantos semitons acima da casa fica o tom maior com a mesma armadura. */
const PARENT: Record<Mode, number> = { maior: 0, menor: 3, mixolídio: 5, dórico: 10 }

/** Onde a frase mora: a casa, o modo e a região do instrumento. */
interface Place { tonic: number; mode: Mode; low: number; high: number }
const at = (tonics: number[], low: number, high: number, mode: Mode = 'maior'): Place[] => tonics.map((tonic) => ({ tonic, mode, low, high }))

/** Alturas como soam. A flauta soprano soa uma oitava acima do que lê: 79 é o Sol da segunda linha. */
const FLUTE: Record<ReadingLevel, Place[]> = {
  // Só a mão esquerda. Sem o Fá na conversa, a armadura fica limpa: ver `signatureOf`.
  1: at([7], 79, 86),
  2: at([0, 5], 77, 86),
  3: at([0, 5, 7], 72, 86),
  4: [...at([0, 5, 7, 2], 72, 88), ...at([9, 4], 74, 88, 'menor')],
  5: [...at([0, 5, 7, 2, 10], 72, 91), ...at([9, 4, 2, 7], 72, 89, 'menor')],
}
const KEYS: Record<ReadingLevel, Place[]> = {
  // A mão parada em cinco teclas, do Dó ao Sol.
  1: at([0], 60, 67),
  2: at([0, 5], 60, 72),
  3: at([0, 7, 5], 60, 76),
  4: [...at([0, 7, 5, 2, 10], 57, 79), ...at([9, 4], 57, 79, 'menor')],
  5: [...at([0, 7, 5, 2, 10, 9, 3], 55, 84), ...at([9, 4, 2, 7], 55, 84, 'menor')],
}

/** Na gaita tudo é contado a partir do tom dela, e só com notas naturais: ler já é bastante. */
function harpPlaces(level: ReadingLevel, inst: Extract<Instrument, { id: 'gaita' }>): Place[] {
  const hole = (n: number, dir: 'blow' | 'draw') => inst.harp.notes.find((x) => x.hole === n && x.dir === dir)!.midi
  const home = hole(4, 'blow') % 12
  const first = (to: number) => at([home], hole(4, 'blow'), to)
  if (level === 1) return first(hole(6, 'draw'))
  if (level === 2) return first(hole(7, 'blow'))
  if (level === 3) return first(hole(8, 'blow'))
  const second = at([(home + 7) % 12], hole(2, 'draw'), hole(6, 'draw'), 'mixolídio')
  if (level === 4) return [...first(hole(9, 'blow')), ...at([home], hole(2, 'blow'), hole(6, 'draw')), ...second]
  return [...at([home], hole(3, 'blow'), hole(10, 'blow')), ...second, ...at([(home + 2) % 12], hole(4, 'draw'), hole(8, 'draw'), 'dórico')]
}

const placesOf = (inst: Instrument, level: ReadingLevel) =>
  inst.id === 'gaita' ? harpPlaces(level, inst) : (inst.id === 'flauta' ? FLUTE : KEYS)[level]

function signatureOf(p: Place, id: InstrumentId, level: ReadingLevel): number {
  // Com cinco notas e nenhum Fá, um sustenido na clave só assustaria quem está começando.
  return id === 'flauta' && level === 1 ? 0 : (p.tonic + PARENT[p.mode]) % 12
}

/** Pseudoaleatório com semente: a mesma semente dá sempre a mesma frase. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

type Random = () => number
const pick = <T,>(list: readonly T[], rand: Random): T => list[Math.floor(rand() * list.length)]!
function weighted<T>(list: { of: T; w: number }[], rand: Random): T {
  let left = rand() * list.reduce((n, x) => n + x.w, 0)
  for (const x of list) if ((left -= x.w) < 0) return x.of
  return list.at(-1)!.of
}

/** Figuras de um compasso, em tempos. Negativo é pausa. Cada nível lê também as dos anteriores. */
const CELLS: { level: ReadingLevel; beats: 1 | 2 | 3 | 4; cell: number[] }[] = [
  { level: 1, beats: 2, cell: [1, 1] },
  { level: 1, beats: 2, cell: [2] },
  { level: 2, beats: 1, cell: [1] },
  { level: 2, beats: 4, cell: [3, 1] },
  { level: 2, beats: 4, cell: [1, 2, 1] },
  { level: 3, beats: 1, cell: [0.5, 0.5] },
  { level: 3, beats: 2, cell: [1, 0.5, 0.5] },
  { level: 4, beats: 2, cell: [1.5, 0.5] },
  { level: 4, beats: 1, cell: [-1] },
  { level: 5, beats: 2, cell: [0.5, 1, 0.5] },
  { level: 5, beats: 1, cell: [0.5, 0.25, 0.25] },
  { level: 5, beats: 1, cell: [0.25, 0.25, 0.5] },
  { level: 5, beats: 1, cell: [-0.5, 0.5] },
]
/** Como a pergunta e a resposta acabam: sempre numa nota longa, para dar tempo de respirar e ler adiante. */
const ENDS: Record<3 | 4, { level: ReadingLevel; cell: number[] }[]> = {
  4: [{ level: 1, cell: [2, 2] }, { level: 1, cell: [1, 1, 2] }, { level: 2, cell: [1, 3] }, { level: 3, cell: [0.5, 0.5, 1, 2] }, { level: 4, cell: [1.5, 0.5, 2] }, { level: 5, cell: [0.5, 1, 0.5, 2] }],
  3: [{ level: 2, cell: [1, 2] }, { level: 3, cell: [0.5, 0.5, 2] }, { level: 5, cell: [0.5, 0.25, 0.25, 2] }],
}

/** Um compasso montado de figuras, sempre completo. As figuras novas do nível aparecem mais. */
function bar(size: 3 | 4, level: ReadingLevel, rand: Random): number[] {
  const out: number[] = []
  let left: number = size
  while (left > 0) {
    const fits = CELLS.filter((c) => c.level <= level && c.beats <= left
      // No quatro por quatro, uma figura de dois tempos começa no primeiro ou no terceiro.
      && !(size === 4 && c.beats === 2 && left % 2)
      // Pausa no começo do compasso deixaria a frase sem chão.
      && !(c.cell[0]! < 0 && (left === size || out.at(-1)! < 0)))
    const { cell, beats } = weighted(fits.map((of) => ({ of, w: of.level === level ? 3 : of.level === level - 1 ? 2 : 1 })), rand)
    out.push(...cell)
    left -= beats
  }
  return out
}

const end = (size: 3 | 4, level: ReadingLevel, rand: Random) => pick(ENDS[size].filter((e) => e.level <= level), rand).cell
const notesIn = (rhythm: number[]) => rhythm.filter((b) => b > 0)

interface Pool { midis: number[]; degrees: number[] }

/**
 * Anda pela escala sem passar do salto do nível e chega, na última nota, a um dos graus pedidos.
 * Antes de cada passo, só valem as notas de onde ainda dá para chegar.
 */
function walk({ midis, degrees }: Pool, from: { i: number; way: number; beats: number }, rhythm: number[], goal: (step: number) => number[] | null, leap: number, rand: Random): number[] | null {
  const n = rhythm.length
  const fits = (step: number, i: number) => goal(step)?.includes(degrees[i]!) ?? true
  const near = (a: number, b: number) => Math.abs(midis[a]! - midis[b]!) <= leap
  const open: boolean[][] = Array.from({ length: n }, () => midis.map(() => false))
  for (let s = n - 1; s >= 0; s--) for (let i = 0; i < midis.length; i++) {
    open[s]![i] = fits(s, i) && (s === n - 1 || midis.some((_, j) => open[s + 1]![j] && near(i, j)))
  }
  const out: number[] = []
  let { i, way, beats } = from
  for (let s = 0; s < n; s++) {
    const wide = Math.abs(way) > 2
    const next = midis.flatMap((_, j) => {
      if (!open[s]![j] || !near(i, j)) return []
      const move = j - i
      // Nota curta repetida pediria língua rápida, e o microfone nem sempre separa as duas.
      if (move === 0 && (beats < 1 || rhythm[s]! < 1)) return []
      const size = Math.abs(move)
      let w = size === 0 ? 0.7 : size === 1 ? 6 : size === 2 ? 2.4 : 1.1
      if (move * way > 0) w *= 1.7
      // Depois de um salto grande, a melodia volta por dentro dele.
      if (wide && !(size === 1 && move * way < 0)) w *= 0.12
      return [{ of: j, w }]
    })
    if (!next.length) return null
    const j = weighted(next, rand)
    way = j - i || way
    i = j
    beats = rhythm[s]!
    out.push(j)
  }
  return out
}

function attempt(inst: Instrument, level: ReadingLevel, rand: Random): Phrase | null {
  const place = pick(placesOf(inst, level), rand)
  const steps = STEPS[place.mode]
  const degreeOf = (midi: number) => steps.indexOf((midi - place.tonic + 120) % 12) + 1
  const pool: Pool = { midis: [], degrees: [] }
  for (let m = place.low; m <= place.high; m++) {
    const play = degreeOf(m) && playOf(inst, m)
    if (!play || play.spot?.bend || play.spot?.over) continue
    pool.midis.push(m)
    pool.degrees.push(degreeOf(m))
  }
  const size = level >= 2 && rand() < 0.3 ? 3 : 4
  const leap = LEAP[level]

  // Pergunta: sai do acorde de casa e para num grau que pede continuação.
  const first = bar(size, level, rand)
  const second = end(size, level, rand)
  const middle = (pool.midis.length - 1) / 2
  const starts = pool.midis.flatMap((_, i) => ([1, 3, 5].includes(pool.degrees[i]!) ? [{ of: i, w: 1 / (1 + Math.abs(i - middle)) }] : []))
  const start = weighted(starts, rand)
  const one = notesIn(first)
  const a = walk(pool, { i: start, way: 0, beats: one[0]! }, one.slice(1), () => null, leap, rand)
  if (!a) return null
  const opening = [start, ...a]
  const from = (list: number[], beats: number) => ({ i: list.at(-1)!, way: list.length > 1 ? list.at(-1)! - list.at(-2)! : 0, beats })
  const two = notesIn(second)
  const b = walk(pool, from(opening, one.at(-1)!), two, (s) => (s === two.length - 1 ? [2, 5, 7] : null), leap, rand)
  if (!b) return null

  // Resposta: o primeiro compasso volta, igual ou um degrau ao lado, e a frase termina em casa.
  const join = (x: number, y: number) => Math.abs(pool.midis[x]! - pool.midis[y]!) <= leap
  const shifts = [0, -1, 1, 2, -2].flatMap((by) => {
    const moved = opening.map((i) => i + by)
    const whole = moved.every((i) => i >= 0 && i < pool.midis.length)
    return whole && join(b.at(-1)!, moved[0]!) && moved.every((i, k) => k === 0 || join(moved[k - 1]!, i)) ? [{ of: moved, w: by === 0 ? 2 : Math.abs(by) === 1 ? 2.4 : 1 }] : []
  })
  if (!shifts.length) return null
  const third = weighted(shifts, rand)
  const last = end(size, level, rand)
  const four = notesIn(last)
  const d = walk(pool, from(third, one.at(-1)!), four, (s) => (s === four.length - 1 ? [1] : s === four.length - 2 ? [2, 7, 5] : null), leap, rand)
  if (!d) return null

  const line = [...opening, ...b, ...third, ...d]
  const moves = line.slice(1).map((i, k) => Math.abs(i - line[k]!))
  // Uma nota presa ou uma escada reta não treinam a leitura; do nível 2 em diante, algum salto precisa aparecer.
  if (new Set(line).size < Math.min(4, pool.midis.length - 1) || moves.filter((m) => m === 0).length > line.length / 4) return null
  if (level >= 2 && !moves.some((m) => m >= 2)) return null

  const midis = line.map((i) => pool.midis[i]!)
  const raised = new Set<number>()
  if (place.mode === 'menor') midis.forEach((m, k) => {
    // No menor, o sétimo grau sobe quando vai para casa. Vindo do sexto, ficaria um salto estranho.
    if (pool.degrees[line[k]!] === 7 && midis[k + 1] === m + 2 && pool.degrees[line[k - 1]!] !== 6 && playOf(inst, m + 1) && Math.abs(m + 1 - midis[k - 1]!) <= leap) {
      midis[k] = m + 1
      raised.add(k)
    }
  })

  const signature = signatureOf(place, inst.id, level)
  const flats = inst.id === 'gaita' ? inst.harp.flats : SIGNATURE[signature]! < 0
  const notes: PlayNote[] = []
  let time = 0
  for (const beats of [...first, ...second, ...first, ...last]) {
    if (beats > 0) {
      const midi = midis[notes.length]!
      const play = playOf(inst, midi, place.mode === 'mixolídio')!
      const { name, letter } = noteName(midi, flats && !raised.has(notes.length))
      notes.push({ ...play, ...(inst.id === 'gaita' ? { sub: name } : { label: name, sub: letter }), start: time, beats })
    }
    time += Math.abs(beats)
  }
  return {
    notes, beats: time, beatsPerBar: size, signature, level,
    home: `${noteName(place.tonic, flats).name} ${place.mode}`,
    id: notes.map((n) => `${n.midi}@${n.start}`).join(' '),
  }
}

/** Uma frase nova. Com `not`, nunca a mesma de antes. */
export function compose(inst: Instrument, level: ReadingLevel, seed: number, not?: string): Phrase {
  const rand = seeded(seed)
  for (let i = 0; i < 2000; i++) {
    const phrase = attempt(inst, level, rand)
    if (phrase && phrase.id !== not) return phrase
  }
  throw new Error(`Nenhuma frase para ${inst.id} no nível ${level}`)
}

/** A frase do dia: a mesma do acordar ao dormir, e outra amanhã. */
export function daily(inst: Instrument, level: ReadingLevel, day: string): Phrase {
  let h = 2166136261
  for (const c of `${day} ${inst.id} ${level}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return compose(inst, level, h)
}
