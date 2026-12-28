import type { InstrumentId } from '../music/instrument.ts'
import { loadBank } from './bank.ts'
import { getAudio } from './context.ts'
import { cuesOn } from './cues.ts'
import { deafen } from './microphone.ts'
import { reedNote } from './synth.ts'

/** Cada instrumento se apresenta do seu jeito: a gaita e a flauta cantam, a escaleta abre um acorde. */
const HELLO: Record<InstrumentId, [midi: number, at: number, seconds: number][]> = {
  gaita: [[67, 0, 0.16], [72, 0.15, 0.16], [76, 0.3, 0.6]],
  flauta: [[79, 0, 0.13], [84, 0.12, 0.13], [83, 0.24, 0.13], [84, 0.36, 0.5]],
  escaleta: [[60, 0, 0.8], [64, 0.07, 0.73], [67, 0.14, 0.66], [72, 0.21, 0.6]],
}

let turn = 0
/** Uma frase curta ao trocar de instrumento. Se o som demorar a chegar, fica o silêncio: saudação atrasada só confunde. */
export async function greet(id: InstrumentId) {
  if (!cuesOn()) return
  const mine = ++turn
  const context = await getAudio()
  const ready = await Promise.race([loadBank(id).then(() => true), new Promise<false>((ok) => setTimeout(() => ok(false), 700))])
  // Quem passou depressa por dois instrumentos ouve só o último.
  if (!ready || mine !== turn) return
  const now = context.currentTime + 0.03
  deafen(1400)
  const gain = id === 'escaleta' ? 0.2 : 0.42
  for (const [midi, at, seconds] of HELLO[id]) reedNote(context, midi, { when: now + at, seconds, gain, of: id })
}
