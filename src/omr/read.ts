import { inkOf, rotate, sharpen, type Plane } from './image.ts'
import { findStaves, leanOf, straighten } from './staff.ts'
import { readStaff, stepY, type Mark, type Sign } from './symbols.ts'

/** Marca com o lugar dela na foto original, para a pessoa conferir. */
export type Placed = Mark & { at: [number, number] }

export interface SheetReading {
  /** Uma lista por pauta, na ordem da folha. */
  staves: { marks: Placed[]; size: number }[]
  /** Sustenidos (positivos) ou bemóis (negativos) da armadura. */
  key: number
  /** Tempos por compasso que a maioria dos compassos tem. */
  beatsPerBar: number
}

/** Lê uma melodia impressa. A imagem entra em tons de cinza, com 0 para preto. */
export function readSheet(photo: Plane): SheetReading | null {
  const plain = inkOf(photo)
  let ink = sharpen(plain, Math.max(3, Math.round(Math.max(photo.w, photo.h) / 400)), 0.9)
  let back = (x: number, y: number): [number, number] => [x, y]
  let tracks = findStaves(ink)
  if (!tracks.length) return null
  const slope = tracks.map((t) => t.slope).sort((a, b) => a - b)[Math.floor(tracks.length / 2)]!
  if (Math.abs(slope) > 0.006) {
    const turned = rotate(ink, Math.atan(slope))
    const again = findStaves(turned)
    if (again.length >= tracks.length) {
      ink = turned
      back = turned.back
      tracks = again
    }
  }
  const staves = tracks.map((t, i) => {
    // O que está mais perto da pauta vizinha é dela.
    const gap = (o: typeof t | undefined) => (o ? Math.abs(o.top((t.x0 + t.x1) / 2) - t.top((t.x0 + t.x1) / 2)) / t.size : 99)
    const room = [(gap(tracks[i - 1]) - 4) * 0.62, (gap(tracks[i + 1]) - 4) * 0.62] as const
    const flat = straighten(ink, t, ...room, leanOf(straighten(ink, t, ...room)))
    const { marks, key } = readStaff(flat, i === 0)
    return { key, size: t.size, marks: marks.map((m): Placed => ({ ...m, at: back(...flat.from(m.x, m.kind === 'note' ? stepY(m.step) : stepY(4))) })) }
  })
  const votes = new Map<number, number>()
  for (const s of staves) if (s.key.found) votes.set(s.key.count, (votes.get(s.key.count) ?? 0) + 1)
  const key = [...votes].sort((a, b) => b[1] - a[1] || Math.abs(b[0]) - Math.abs(a[0]))[0]?.[0] ?? 0
  const read = staves.map(({ marks, size }) => ({ marks, size }))
  return { staves: read, key, beatsPerBar: usualBar(read.flatMap((s) => s.marks)) }
}

export function barsIn<T extends Mark>(marks: T[]): T[][] {
  const bars: T[][] = [[]]
  for (const m of marks) if (m.kind === 'bar') bars.push([])
  else bars[bars.length - 1]!.push(m)
  return bars.filter((b) => b.length)
}

const sum = (bar: Mark[]) => bar.reduce((s, m) => s + (m.kind === 'bar' ? 0 : m.beats), 0)

function usualBar(marks: Mark[]): number {
  const votes = new Map<number, number>()
  for (const bar of barsIn(marks)) {
    const s = Math.round(sum(bar) * 4) / 4
    if (s >= 1 && s <= 6) votes.set(s, (votes.get(s) ?? 0) + 1)
  }
  return [...votes].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 4
}

const SCALE = [0, 2, 4, 5, 7, 9, 11]
const ORDER = [3, 0, 4, 1, 5, 2, 6]
const ALTER: Record<Sign, number> = { sharp: 1, flat: -1, natural: 0 }

export interface ReadNote {
  midi: number | null
  beats: number
  at: [number, number]
}
export interface ReadBar {
  notes: ReadNote[]
  /** Tempos que as marcas somam. */
  total: number
  /** A soma dos tempos bate com a fórmula de compasso. */
  fits: boolean
}

/** Transforma as marcas em notas, na clave de Sol, com a armadura e o compasso que a pessoa confirmou. */
export function notesOf(reading: SheetReading, key = reading.key, beatsPerBar = reading.beatsPerBar): ReadBar[] {
  // A barra no fim da pauta às vezes não é impressa, então cada pauta fecha o seu compasso.
  const bars = reading.staves.flatMap((s) => barsIn(s.marks))
  let held: ReadNote | null = null
  return bars.map((bar, i) => {
    const marks = settle(bar, beatsPerBar)
    const signs = new Map<number, number>()
    const notes: ReadNote[] = []
    for (const m of marks) {
      if (m.kind === 'bar') continue
      if (m.kind === 'rest') {
        notes.push({ midi: null, beats: m.beats, at: m.at })
        held = null
        continue
      }
      // Passo 0 é o Fá5: sete notas por oitava, contadas para baixo.
      const degree = 38 - m.step
      const letter = degree % 7
      const place = ORDER.indexOf(letter)
      if (m.sign) signs.set(degree, ALTER[m.sign])
      const alter = signs.get(degree) ?? (key > place ? 1 : key < 0 && 6 - place < -key ? -1 : 0)
      const midi = 12 * (Math.floor(degree / 7) + 0) + SCALE[letter]! + alter + 12
      if (held && held.midi === midi) held.beats += m.beats
      else {
        held = { midi, beats: m.beats, at: m.at }
        notes.push(held)
      }
      if (!m.tied) held = null
    }
    const total = sum(marks)
    // O primeiro e o último podem ser incompletos, por causa da anacruse.
    const edge = i === 0 || i === bars.length - 1
    return { notes, total, fits: Math.abs(total - beatsPerBar) < 0.05 || (edge && total < beatsPerBar) }
  }).filter((b) => b.notes.length)
}

/** Usa a soma do compasso para decidir entre leituras parecidas. */
function settle<T extends Mark>(bar: T[], beatsPerBar: number): T[] {
  let over = sum(bar) - beatsPerBar
  if (Math.abs(over) < 0.02) return bar
  const fixed = bar.map((m) => {
    if (m.kind !== 'rest' || m.other === undefined || Math.abs(over + m.other - m.beats) > 0.02) return m
    over = 0
    return { ...m, beats: m.other }
  })
  if (Math.abs(over) < 0.02) return fixed
  // Três notas iguais sob a mesma barra que sobram no compasso são uma quiáltera.
  for (let i = 0; i + 2 < fixed.length && over > 0.2; i++) {
    const [a, b, c] = [fixed[i]!, fixed[i + 1]!, fixed[i + 2]!]
    const before = fixed[i - 1]
    if (a.kind !== 'note' || b.kind !== 'note' || c.kind !== 'note' || !a.joined || !b.joined || c.joined) continue
    if ((before?.kind === 'note' && before.joined) || a.beats !== b.beats || b.beats !== c.beats || a.beats > over + 0.02) continue
    for (let k = i; k < i + 3; k++) fixed[k] = { ...fixed[k]!, beats: a.beats * 2 / 3 }
    over -= a.beats
  }
  return fixed
}
