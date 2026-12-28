import { drawAbc } from '../music/abc.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Phrase } from './phrase.ts'

/** A frase em ABC, com dois compassos por linha: assim a nota fica do tamanho da parede. */
export function wallAbc(p: Phrase, inst: InstrumentId, tabs = false): string {
  const abc = drawAbc(p, inst, p.signature, false, tabs ? p.notes.map((n) => n.label) : undefined)
  if (!abc) throw new Error(`Frase sem desenho: ${p.id}`)
  const lines = abc.split('\n')
  // As duas linhas ficam próximas: espaço vazio entre elas só faria a nota encolher.
  const head = [lines[0], '%%staffsep 34', '%%stretchlast 1', ...lines.slice(1, 4)]
  const [music, words] = lines.slice(4)
  const half = (line: string) => {
    const bars = line.split(' | ')
    return [`${bars.slice(0, 2).join(' | ')} |`, bars.slice(2).join(' | ')]
  }
  const [top, low] = half(music!)
  if (!words) return [...head, top, low].join('\n')
  const [under, below] = half(words.slice(3))
  return [...head, top, `w: ${under}`, low, `w: ${below}`].join('\n')
}

const LONG: [number, string][] = [[4, 'quatro tempos'], [3, 'três tempos'], [2, 'dois tempos'], [1.5, 'um tempo e meio'], [1, 'um tempo'], [0.5, 'meio tempo'], [0.25, 'um quarto de tempo']]

/** A frase em palavras, compasso a compasso, para quem não vê a pauta. */
export function readAloud(p: Phrase): string {
  const bars = Array.from({ length: p.beats / p.beatsPerBar }, (_, b) => p.notes
    .filter((n) => Math.floor(n.start / p.beatsPerBar) === b)
    .map((n) => `${n.spot ? `${n.label} (${n.sub})` : n.label}, ${LONG.find(([b]) => b === n.beats)![1]}`).join('; '))
  return `Frase em ${p.home}, ${p.beatsPerBar} por 4. ${bars.map((b, i) => `Compasso ${i + 1}: ${b}.`).join(' ')}`
}
