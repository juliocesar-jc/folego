// Quanto varia o instante em que o app percebe a entrada de cada nota. É isso que limita o rigor do metrônomo.
// Uso: node tests/bench/entrada.ts [gaita|flauta|escaleta]
import { Listener, WINDOW } from '../../src/audio/listener.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../../src/music/instrument.ts'
import { drillsOf } from '../../src/content/lessons.ts'
import { playsOf } from '../../src/music/plays.ts'
import { inTempo } from '../../src/practice/tempo.ts'
import { random, reed, TIMBRES } from '../synth.ts'

const RATE = 48000
for (const id of INSTRUMENT_IDS.filter((i) => !process.argv[2] || i === process.argv[2])) {
  const inst = buildInstrument(id, { harp: 'C', flute: 'german', melodica: 32 } as never)
  for (const bpm of [60, 120]) {
    const off: number[] = []
    let lost = 0
    let total = 0
    for (const [k, timbre] of Object.values(TIMBRES).entries()) for (const drill of drillsOf(id).slice(0, 5)) {
      const paced = inTempo(playsOf(inst, drill.notes))
      if (!paced) continue
      const beat = 60 / bpm
      const dice = random(k + 7)
      const notes = paced.notes.slice(0, 7)
      const seconds = (notes.at(-1)!.start + 2) * beat
      const audio = new Float32Array(Math.ceil((seconds + 0.3) * RATE) + WINDOW)
      for (let i = 0; i < audio.length; i++) audio[i] = (dice() - 0.5) * 0.004
      for (const n of notes) {
        const sound = reed([{ midi: n.midi }], n.beats * beat * 0.88, RATE, timbre, k + 1)
        const at = WINDOW + Math.round((n.start * beat + 0.2) * RATE)
        for (let i = 0; i < sound.length && at + i < audio.length; i++) audio[at + i]! += sound[i]!
      }
      const listener = new Listener(inst, 0.002)
      const seen: [number, number | null][] = []
      for (let end = WINDOW; end <= audio.length; end += RATE / 60) {
        const r = listener.push(audio.subarray(end - WINDOW, end), RATE, ((end - WINDOW) / RATE) * 1000)
        seen.push([(end - WINDOW) / RATE - 0.2, 'midi' in r.heard ? r.heard.midi : null])
      }
      for (const [i, n] of notes.entries()) {
        const from = n.start * beat
        // Nota repetida: só vale depois do silêncio entre as duas.
        const first = seen.find(([t, m]) => t > from + (notes[i - 1]?.midi === n.midi ? 0.02 : -0.02) && t < from + beat * 0.9 && m === n.midi)
        total++
        if (first) off.push(first[0] - from); else lost++
      }
    }
    off.sort((a, b) => a - b)
    const at = (p: number) => Math.round(1000 * off[Math.floor((off.length - 1) * p)]!)
    console.log(id, bpm, 'bpm', total, 'notas, perdidas', lost, '| atraso ms: 5%', at(0.05), 'meio', at(0.5), '95%', at(0.95))
  }
}
