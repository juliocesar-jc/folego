import { bankReady } from '../audio/bank.ts'
import { getAudio } from '../audio/context.ts'
import { room } from '../audio/room.ts'
import { reedNote } from '../audio/synth.ts'
import type { InstrumentId } from '../music/instrument.ts'

/** Frase curta de cada instrumento, em um arpejo qualquer: semitons e tempos. */
const RIFF: Record<InstrumentId, [midi: number, at: number, long: number][]> = {
  gaita: [[67, 0, 0.18], [72, 0.18, 0.18], [76, 0.36, 0.18], [79, 0.54, 0.7], [76, 0.54, 0.7]],
  flauta: [[79, 0, 0.16], [83, 0.16, 0.16], [86, 0.32, 0.16], [91, 0.48, 0.75]],
  escaleta: [[60, 0, 0.2], [64, 0.2, 0.2], [67, 0.4, 0.2], [72, 0.6, 0.8], [67, 0.6, 0.8], [64, 0.6, 0.8]],
}

let turn = 0
/** Toca a frase curta do instrumento, sempre com a gravação dele. Se ela não chegar a tempo, fica o silêncio. */
export async function sing(of: InstrumentId) {
  const mine = ++turn
  const [audio, ready] = await Promise.all([getAudio(), bankReady(of, 2500)])
  // Quem passou depressa por dois instrumentos ouve só o último.
  if (!ready || mine !== turn) return
  for (const [midi, at, long] of RIFF[of]) reedNote(audio, midi, { when: audio.currentTime + 0.03 + at, seconds: long, gain: 0.13, to: room(audio), of })
}
