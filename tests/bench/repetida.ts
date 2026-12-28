// A nota repetida: o app percebe quando a pessoa separa, e não inventa separação num sopro só?
// Uso: node tests/bench/repetida.ts [gaita|flauta|escaleta]
import { Listener, WINDOW } from '../../src/audio/listener.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../../src/music/instrument.ts'
import { random, reed, TIMBRES } from '../synth.ts'

const RATE = 48000
for (const id of INSTRUMENT_IDS.filter((i) => !process.argv[2] || i === process.argv[2])) {
  const inst = buildInstrument(id, { harp: 'C', flute: 'german', melodica: 32 } as never)
  const midi = id === 'flauta' ? 79 : 72
  // Fundo do corte entre duas notas (0 é silêncio) e quanto ele dura.
  for (const [floor, gap] of [[0, 0.09], [0, 0.05], [0.2, 0.06], [0.4, 0.06], [1, 0]] as const) {
    let found = 0
    let total = 0
    const late: number[] = []
    for (const [k, timbre] of Object.values(TIMBRES).entries()) for (const beat of [0.5, 0.35]) {
      const audio = reed([{ midi }], 8 * beat + 0.6, RATE, timbre, k + 1)
      const dice = random(k + 3)
      for (let i = 0; i < audio.length; i++) {
        const t = i / RATE - 0.3
        const next = Math.round(t / beat) * beat
        const d = next - t
        // Tremor de sopro de quem está começando: 15% de volume, quatro vezes por segundo.
        const breath = 1 + 0.15 * Math.sin(2 * Math.PI * 4 * t)
        const cut = next > 0 && next < 7.5 * beat && d > 0 && d < gap ? floor : 1
        audio[i] = audio[i]! * breath * cut + (dice() - 0.5) * 0.004
      }
      const listener = new Listener(inst, 0.002)
      const hits: number[] = []
      let quiet = 0
      for (let end = WINDOW; end <= audio.length; end += RATE / 60) {
        const r = listener.push(audio.subarray(end - WINDOW, end), RATE, (end / RATE) * 1000)
        const t = end / RATE - 0.3
        const on = 'midi' in r.heard && r.heard.midi === midi
        if (r.attack || (on && quiet > 0.05)) hits.push(t)
        quiet = on ? 0 : quiet + 1 / 60
      }
      for (let n = 1; n < 8; n++) {
        total++
        const hit = hits.find((t) => t > n * beat - 0.03 && t < n * beat + 0.2)
        if (hit !== undefined) { found++; late.push(hit - n * beat) }
      }
    }
    late.sort((a, b) => a - b)
    console.log(id, floor === 1 ? 'sopro só' : `corte até ${floor * 100}% por ${gap * 1000} ms`, `| percebidas ${found}/${total}`, late.length ? `| atraso ${Math.round(late[0]! * 1000)} a ${Math.round(late.at(-1)! * 1000)} ms` : '')
  }
}
