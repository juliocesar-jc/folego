import { Listener, WINDOW } from '../../src/audio/listener.ts'
import { drillsOf, type Drill } from '../../src/content/lessons.ts'
import type { Instrument } from '../../src/music/instrument.ts'
import { RhythmGrader, rhythmScore, tightFor } from '../../src/practice/rhythm.ts'
import { pacedOf } from '../../src/practice/tempo.ts'
import { reed, TIMBRES } from '../synth.ts'

export type Played = { midi: number; from: number; to: number }
export const rhythm = (inst: Instrument) => drillsOf(inst.id).filter((d) => d.rhythm)

/** Tempo de cada nota em segundos, e a folga que a tela usa. */
export function timing(drill: Drill, inst: Instrument, tempo: number) {
  const paced = pacedOf(drill, inst)!
  const beat = 60 / (tempo * (paced.pulse ?? 1))
  const notes = paced.notes.map((n) => ({ midi: n.midi, from: n.start * beat, to: (n.start + n.beats) * beat }))
  return { notes, window: tightFor(Math.min(60 / tempo, Math.min(...paced.notes.map((n) => n.beats)) * beat * 2)), seconds: paced.beats * beat }
}
/** Quem separa as notas com a língua solta cada uma um instante antes da próxima. */
export const trim = (notes: Played[]) => notes.map((n) => ({ ...n, to: n.to - Math.min(0.06, (n.to - n.from) * 0.2) }))

/** O exercício inteiro tocado em som, passando pelo ouvido do app. */
export function hearDrill(drill: Drill, inst: Instrument, tempo: number) {
  const rate = 48000
  const { notes, window, seconds } = timing(drill, inst, tempo)
  const audio = new Float32Array(Math.round((seconds + 1) * rate))
  for (const n of trim(notes)) {
    const tone = reed([{ midi: n.midi }], n.to - n.from, rate, TIMBRES.redondo!, n.midi)
    const edge = 0.012 * rate
    const at = Math.round(n.from * rate)
    tone.forEach((x, i) => { audio[at + i]! += x * Math.min(1, i / edge, (tone.length - i) / edge) })
  }
  const ear = new Listener(inst, 0.0005)
  const g = new RhythmGrader(notes, 0, window)
  for (let end = WINDOW; end <= audio.length; end += rate / 60) {
    const r = ear.push(audio.subarray(end - WINDOW, end), rate, (end / rate) * 1000)
    g.push(end / rate, r.heard, r.attack)
  }
  const verdicts = g.finish()
  const details = g.details(true, true)
  return { score: rhythmScore(verdicts, true, 1, details), say: verdicts.map((v, i) => details[i] ?? v).join(' ') }
}
