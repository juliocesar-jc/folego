import type { Played } from './events.ts'
import { chordClasses, type Clima } from './climas.ts'

/** Pausa que ainda é respiração dentro da mesma frase, em semínimas. */
const BREATH = 1

export interface Summary {
  notes: number
  /** Voltas inteiras da banda. */
  turns: number
  /** Notas mais usadas, pela duração somada. */
  favourites: number[]
  /** A maior sequência sem pausa. */
  phrase: Played[]
  /** Tempos fortes em que a pessoa tocava, e em quantos a nota era do acorde. */
  strong: { sounding: number; landed: number }
  /** Em quais compassos da volta ela tocou mais, de 0 a 1. */
  bars: number[]
}

/** Primeira batida do compasso e a do meio, quando ele tem quatro. */
const strongOf = (c: Pick<Clima, 'beatsPerBar'>) => (c.beatsPerBar === 4 ? [0, 2] : [0])

/** O que aconteceu, contado em semínimas a partir da primeira cabeça. Nada aqui é nota. */
export function summarize(notes: Played[], clima: Clima, tonic: number, beats: number): Summary {
  const { bars, beatsPerBar } = clima
  const long = new Map<number, number>()
  const time = bars.map(() => 0)
  let phrase: Played[] = []
  let run: Played[] = []
  for (const n of notes) {
    long.set(n.midi, (long.get(n.midi) ?? 0) + n.to - n.from)
    run = run.length && n.from - run.at(-1)!.to <= BREATH ? [...run, n] : [n]
    if (run.length > phrase.length) phrase = run
    const bar = Math.floor(n.from / beatsPerBar) % bars.length
    if (bar >= 0) time[bar]! += n.to - n.from
  }
  let sounding = 0
  let landed = 0
  for (let bar = 0; bar * beatsPerBar < beats; bar++) {
    const chord = chordClasses(bars[bar % bars.length]!, tonic)
    for (const s of strongOf(clima)) {
      const at = bar * beatsPerBar + s
      // Quem entra um fio depois da batida ainda pousou nela.
      const n = notes.findLast((x) => x.from <= at + 0.25 && x.to >= at + 0.05)
      if (!n) continue
      sounding++
      if (chord.includes(n.midi % 12)) landed++
    }
  }
  const most = Math.max(...time)
  return {
    notes: notes.length,
    turns: Math.floor(beats / (bars.length * beatsPerBar) + 0.02),
    favourites: [...long].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([midi]) => midi),
    phrase, strong: { sounding, landed },
    bars: time.map((t) => (most ? t / most : 0)),
  }
}
