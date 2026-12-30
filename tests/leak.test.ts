import { expect, it } from 'vitest'
import { Leak } from '../src/audio/leak.ts'
import { Listener, WINDOW } from '../src/audio/listener.ts'
import { midiOf, Notebook } from '../src/jam/events.ts'
import { buildInstrument } from '../src/music/instrument.ts'
import { random, reed, TIMBRES } from './synth.ts'

const RATE = 48000
const HOP = 800
const put = (into: Float32Array, x: Float32Array, at: number, gain: number) => x.forEach((v, i) => { if (at + i < into.length) into[at + i]! += v * gain })

/** Banda de acordes que trocam a cada meio segundo; ao microfone, chega atrasada e mais fraca. */
function scene(seconds: number, mine: { midi: number; from: number; to: number }[]) {
  const band = new Float32Array(seconds * RATE)
  const timbre = TIMBRES[Object.keys(TIMBRES)[0]!]!
  for (let b = 0; b < seconds * 2; b++) {
    const root = [60, 65, 67, 60][b % 4]!
    for (const m of [root, root + 4, root + 7]) {
      const x = reed([{ midi: m }], 0.5, RATE, timbre, b + m)
      put(band, x.map((v, i) => v * Math.exp((-i / RATE) * 5)), b * 0.5 * RATE, 0.3)
    }
  }
  const mic = new Float32Array(band.length)
  put(mic, band, Math.round(0.08 * RATE), 0.3)
  const noise = random(3)
  for (let i = 0; i < mic.length; i++) mic[i]! += (noise() - 0.5) * 0.002
  for (const n of mine) put(mic, reed([{ midi: n.midi }], n.to - n.from, RATE, timbre, n.midi), n.from * RATE, 0.6)
  return { band, mic }
}

/** Parte do tempo em que a nota aparece na tela. */
function share(band: Float32Array, mic: Float32Array, midi: number, from: number, to: number) {
  const l = new Listener(buildInstrument('escaleta', { harp: 'C', flute: 'german', keys: 32 }), 0.001)
  l.leak = new Leak()
  let [heard, all] = [0, 0]
  for (let e = WINDOW; e <= mic.length; e += HOP) {
    const t = e / RATE
    l.leak.play(band.subarray(e - WINDOW, e), t * 1000)
    const r = l.push(mic.subarray(e - WINDOW, e), RATE, t * 1000)
    if (t < from || t > to) continue
    all++
    if (midiOf(r.heard) === midi) heard++
  }
  return heard / all
}

function hear(seconds: number, mine: Parameters<typeof scene>[1], discount: boolean) {
  const { band, mic } = scene(seconds, mine)
  const l = new Listener(buildInstrument('escaleta', { harp: 'C', flute: 'german', keys: 32 }), 0.001)
  if (discount) l.leak = new Leak()
  const book = new Notebook()
  for (let e = WINDOW; e <= mic.length; e += HOP) {
    const t = e / RATE
    l.leak?.play(band.subarray(e - WINDOW, e), t * 1000)
    const r = l.push(mic.subarray(e - WINDOW, e), RATE, t * 1000)
    book.push(t, midiOf(r.heard), r.attack)
  }
  book.close()
  // Quando a banda toca a mesma nota, ela pode se partir em duas: continua sendo a nota certa.
  return book.notes.map((n) => n.midi).filter((m, i, all) => m !== all[i - 1])
}

it('sem fone, a banda na caixa não vira nota da pessoa', () => {
  expect(hear(5, [], false).length).toBeGreaterThan(3)
  expect(hear(5, [], true)).toEqual([])
})

it('segurar uma nota que a banda também toca não apaga a nota', () => {
  const { band, mic } = scene(8, [{ midi: 60, from: 3, to: 7 }])
  expect(share(band, mic, 60, 3.3, 7)).toBeGreaterThan(0.75)
})

it('por cima da banda, só as notas da pessoa aparecem', () => {
  expect(hear(6, [{ midi: 74, from: 2, to: 2.9 }, { midi: 72, from: 3.2, to: 4.1 }, { midi: 69, from: 4.5, to: 5.4 }], true)).toEqual([74, 72, 69])
})

/** Quadros em que uma banda de notas longas passa por alguém tocando, depois de o volume mudar. */
function mistaken(before: number, after: number, told: boolean, room = 0.3) {
  const seconds = 12
  const band = new Float32Array(seconds * RATE)
  for (let b = 0; b < seconds / 2; b++) put(band, reed([{ midi: [60, 65, 67, 64][b % 4]! }], 2, RATE, TIMBRES.redondo!, b), b * 2 * RATE, 0.3)
  const [turn, late, noise] = [7 * RATE, Math.round(0.08 * RATE), random(5)]
  const mic = band.map((_, i) => (i >= late ? band[i - late]! * room * (i - late >= turn ? after : before) : 0) + (noise() - 0.5) * 0.002)
  const l = new Listener(buildInstrument('escaleta', { harp: 'C', flute: 'german', keys: 32 }), 0.001)
  l.leak = new Leak()
  let wrong = 0
  for (let e = WINDOW; e <= mic.length; e += HOP) {
    l.leak.play(band.subarray(e - WINDOW, e), (e / RATE) * 1000, told ? (e >= turn ? after : before) : 1)
    const r = l.push(mic.subarray(e - WINDOW, e), RATE, (e / RATE) * 1000)
    if (e > turn && midiOf(r.heard) !== null) wrong++
  }
  return wrong
}
it.each([[0.09, 1], [1, 0.09], [0.04, 0.64], [0, 1]])('mexer no volume de %d para %d não faz a banda virar a pessoa', (before, after) => {
  // Uma caixa longe do microfone e outra colada nele. O pouco que escapa sem mexer em nada não é culpa do volume.
  for (const room of [0.3, 1.5]) expect(mistaken(before, after, true, room), `sala ${room}`).toBeLessThanOrEqual(mistaken(after, after, true, room) + 10)
}, 30_000)
