import { drawAbc } from '../music/abc.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Phrase } from './phrase.ts'

/** A frase em ABC, com dois compassos por linha: assim a nota fica do tamanho da parede. */
export function wallAbc(p: Phrase, inst: InstrumentId, tabs = false, perLine: 1 | 2 = 2): string {
  const abc = drawAbc(p, inst, p.signature, false, tabs ? p.notes.map((n) => n.label) : undefined)
  if (!abc) throw new Error(`Frase sem desenho: ${p.id}`)
  const lines = abc.split('\n')
  // As duas linhas ficam próximas: espaço vazio entre elas só faria a nota encolher.
  const head = [lines[0], '%%staffsep 34', '%%stretchlast 1', ...lines.slice(1, 4)]
  const [music, words] = lines.slice(4)
  const cut = (line: string) => {
    const bars = line.split(' | ')
    return Array.from({ length: Math.ceil(bars.length / perLine) }, (_, i) => {
      const part = bars.slice(i * perLine, (i + 1) * perLine).join(' | ')
      return (i + 1) * perLine < bars.length ? `${part} |` : part
    })
  }
  const under = words ? cut(words.slice(3)) : []
  return [...head, ...cut(music!).flatMap((line, i) => (words ? [line, `w: ${under[i]}`] : [line]))].join('\n')
}

const LONG: [number, string][] = [[4, 'quatro tempos'], [3, 'três tempos'], [2, 'dois tempos'], [1.5, 'um tempo e meio'], [1, 'um tempo'], [0.5, 'meio tempo'], [0.25, 'um quarto de tempo']]

/** A frase em palavras, compasso a compasso, para quem não vê a pauta. */
export function readAloud(p: Phrase): string {
  const bars = Array.from({ length: p.beats / p.beatsPerBar }, (_, b) => p.notes
    .filter((n) => Math.floor(n.start / p.beatsPerBar) === b)
    .map((n) => `${n.spot ? `${n.label} (${n.sub})` : n.label}, ${LONG.find(([b]) => b === n.beats)![1]}`).join('; '))
  return `Frase em ${p.home}, ${p.beatsPerBar} por 4. ${bars.map((b, i) => `Compasso ${i + 1}: ${b}.`).join(' ')}`
}
