import type { SongNote } from '../music/song.ts'
import { DIRECT, HIDDEN, OUT } from './lead-weights.ts'
import { melodyOf, type Part } from './tune.ts'

/*
 * Qual faixa de um arquivo de banda é a melodia? Cada faixa vira uma lista de medidas; os pesos foram ajustados
 * em metade dos arquivos de teste e medidos na outra metade (tests/bench/faixas.ts).
 */

const SUNG = /melod|vocal|vox\b|\bvo[cz]|voice|voix|\bcant|\bsing|gesang|stimme|chant|karaok|lyric|letra|\blead\b(?!.*(guit|gtr))|sopran|superius|discant|\bs\.?$/i
const SOLO = /flaut|flute|fl[öû]t|violin|geige|sax|trumpet|trompet|oboe|clarin|harm[oô]nic|gaita|whistle|solo|guitar.*lead|lead.*guitar/i
const BACKING = /bass|baix|contrab|drum|bater|perc|chord|acord|cifra|pad\b|string|cordas|ritm|rhythm|strum|arpeg|comp\b|acomp|accomp|begleit|piano|klav|organ|[oó]rg[aã]o|guitar|viol[aã]o|cello|tuba|\bleft|esquerd|\blh\b|synth|efeito|\bfx\b|cont[ií]nuo|orgel/i
const SECOND = /alto|tenor|barit|harmon(y|ia|ies)|back|choir|coro|chorus|\b(2|3|4|ii|iii|iv)\b|segund|second|terceir|contra|counter|dueto|duet/i

/** Medidas de uma faixa, na ordem dos pesos. */
export const MEASURES = [
  'nome de voz', 'nome de solo', 'nome de acompanhamento', 'nome de segunda voz', 'letra junto', 'timbre de baixo', 'timbre de fundo', 'timbre de voz ou solo',
  'acordes', 'grave demais', 'agudo demais', 'por cima', 'por baixo', 'cobertura', 'graus vizinhos', 'saltos', 'compasso repetido', 'notas iguais', 'corrida', 'lenta demais', 'respiros', 'figuras variadas', 'força',
  'a mais aguda', 'a mais aguda de um coro', 'mais notas que as outras', 'uma nota por vez', 'frases',
] as const

const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n))
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length)
const share = <T>(list: T[], is: (x: T, i: number) => boolean) => list.filter(is).length / Math.max(1, list.length)

/** O que está soando em cada meio tempo: a altura mais aguda, ou nada. */
function contour(notes: SongNote[], end: number): Int16Array {
  const cells = new Int16Array(Math.min(20_000, Math.ceil(end * 2) + 1))
  for (const n of notes) {
    const to = Math.min(cells.length, Math.max(Math.floor(n.start * 2) + 1, Math.ceil((n.start + n.beats) * 2 - 0.2)))
    for (let i = Math.floor(n.start * 2); i < to; i++) if (cells[i]! < n.midi) cells[i] = n.midi
  }
  return cells
}

export function measure(parts: Part[]): number[][] {
  const end = parts.reduce((e, p) => p.notes.reduce((x, n) => Math.max(x, n.start + n.beats), e), 0)
  const contours = parts.map((p) => contour(p.notes, end))
  const loudest = Math.max(1, ...parts.map((p) => p.loud ?? 0))
  const lines = parts.map((p) => melodyOf(p.notes))
  const middles = lines.map((line) => line.map((n) => n.midi).toSorted((a, b) => a - b)[line.length >> 1] ?? 60)
  const crowds = parts.map((p, i) => p.notes.length / Math.max(1, lines[i]!.length) - 1)
  const counts = mean(lines.map((l) => l.length))
  const highest = Math.max(...middles)
  // Só vozes de uma nota por vez, com quantidades parecidas de notas: um coro ou um quarteto.
  const choir = crowds.every((c) => c < 0.15) && lines.every((l) => l.length > counts * 0.45)
  return parts.map((part, at) => {
    const { program = -1, sung = 0, loud } = part
    // O leitor de partituras escreve ", voz 2" no nome: isso não quer dizer que alguém canta.
    const name = part.name.replace(/, voz \d+$/, '')
    const line = lines[at]!
    const steps = line.slice(1).map((n, i) => Math.abs(n.midi - line[i]!.midi))
    const middle = middles[at]!
    const mine = contours[at]!
    let [sounding, above, below] = [0, 0, 0]
    for (let i = 0; i < mine.length; i++) {
      if (!mine[i]) continue
      sounding++
      if (contours.every((c, o) => o === at || c[i]! <= mine[i]!)) above++
      if (contours.length > 1 && contours.every((c, o) => o === at || !c[i] || c[i]! > mine[i]!)) below++
    }
    // Compassos de quatro tempos bastam para achar um acompanhamento que se repete.
    const bars = new Map<number, string>()
    for (const n of line) {
      const bar = Math.floor(n.start / 4)
      bars.set(bar, `${bars.get(bar) ?? ''}${n.midi - middle}@${(n.start % 4).toFixed(1)} `)
    }
    const patterns = [...bars.values()]
    const active = line.length ? line.at(-1)!.start + line.at(-1)!.beats - line[0]!.start : 1
    const pace = line.length / Math.max(1, sounding / 2)
    const lengths = new Set(line.map((n) => Math.round(n.beats * 4)))
    return [
      +SUNG.test(name), +SOLO.test(name), +BACKING.test(name), +SECOND.test(name), sung,
      +(program >= 32 && program <= 39 || program === 43 || program === 58), +(program >= 44 && program <= 51 || program >= 88 && program <= 103 || program >= 112),
      +(program >= 52 && program <= 54 || program >= 56 && program <= 87 || program === 22 || program === 40),
      clamp(crowds[at]!, 0, 2), clamp((57 - middle) / 12, 0, 2), clamp((middle - 82) / 12, 0, 2),
      above / Math.max(1, sounding), below / Math.max(1, sounding), clamp((bars.size * 4) / Math.max(4, end)),
      share(steps, (s) => s > 0 && s <= 2), share(steps, (s) => s > 4), 1 - new Set(patterns).size / Math.max(1, patterns.length), share(steps, (s) => s === 0),
      clamp(Math.log2(pace / 2), 0, 2), clamp(Math.log2(0.6 / pace), 0, 3), clamp(1 - sounding / 2 / Math.max(1, active)),
      clamp(lengths.size / 6), loud === undefined ? 0 : loud / loudest - mean(parts.map((p) => (p.loud ?? 0) / loudest)),
      +(middle === highest), +(choir && middle === highest), clamp(Math.log2(line.length / counts), -2, 2), +(crowds[at]! < 0.03),
      // Quem canta para e respira entre as frases; quem acompanha segue direto.
      clamp((line.filter((n, i) => i > 0 && n.start - line[i - 1]!.start - line[i - 1]!.beats > 0.4).length * 16) / Math.max(8, active)),
    ]
  })
}

const points = (m: number[]) =>
  HIDDEN.reduce((sum, row, h) => sum + OUT[h]! * Math.tanh(m.reduce((n, x, i) => n + x * row[i]!, row[m.length]!)), 0) + m.reduce((n, x, i) => n + x * DIRECT[i]!, 0)

export interface Voice {
  part: Part
  /** Chance de ser a melodia, de 0 a 1, perto das outras faixas do arquivo. */
  chance: number
}

/** As faixas com notas, da mais provável para a menos. */
export function rankVoices(all: Part[]): Voice[] {
  const parts = all.filter((p) => p.notes.length > 2)
  const scores = measure(parts).map(points)
  const most = Math.max(...scores)
  const powers = scores.map((p) => Math.exp(p - most))
  const total = powers.reduce((a, b) => a + b, 0)
  return parts.map((part, i) => ({ part, chance: powers[i]! / total })).toSorted((a, b) => b.chance - a.chance)
}

/** Meio de uma lista de alturas; 0.7 pega a parte de cima. */
const level = (notes: SongNote[], at: number) => notes.map((n) => n.midi).toSorted((a, b) => a - b)[Math.floor(notes.length * at)] ?? 0

/**
 * A linha de cima de uma faixa com acordes, como um arranjo de piano. Uma nota mais grave que entra enquanto a de cima
 * ainda soa é acompanhamento; na introdução e nos respiros, o que fica muito abaixo da melodia também.
 */
export function topLine(notes: SongNote[]): SongNote[] {
  const sorted = notes.toSorted((a, b) => a.start - b.start || b.midi - a.midi)
  const line: SongNote[] = []
  for (const n of sorted) {
    const last = line.at(-1)
    if (last && n.start - last.start < 0.06) {
      if (n.midi > last.midi) line[line.length - 1] = n
      continue
    }
    const held = line.slice(-4).some((k) => k.midi - n.midi > 2 && k.start + k.beats > n.start + Math.min(1, n.beats) * 0.3)
    if (!held) line.push(n)
  }
  // Uma nota por vez já é uma melodia: os graves dela ficam.
  const crowded = sorted.filter((n, i) => i > 0 && n.start - sorted[i - 1]!.start < 0.06).length > notes.length * 0.08
  if (!crowded) return notes
  const floor = level(line, 0.7) - 12
  const high = line.filter((n) => n.midi > floor)
  return high.filter((n, i) => n.midi > level(high.slice(Math.max(0, i - 8), i + 9), 0.5) - 10)
}
