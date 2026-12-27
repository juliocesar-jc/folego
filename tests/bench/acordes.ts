/**
 * Mede a conferência de acordes: o certo, com uma nota a menos, com uma vizinha a mais e outro no lugar.
 * Uso: node tests/bench/acordes.ts [amostras por caso]
 */
import { fork } from 'node:child_process'
import { CHORD_WINDOW, chordKey } from '../../src/audio/chord.ts'
import { Listener, type Heard } from '../../src/audio/listener.ts'
import { drillsOf } from '../../src/content/lessons.ts'
import { buildHarp, HARP_KEYS } from '../../src/music/harmonica.ts'
import { range, type Instrument, type Play } from '../../src/music/instrument.ts'
import { playsOf } from '../../src/music/plays.ts'
import { CONDITIONS, room, type Condition } from './scenarios.ts'

const RATE = 48000
export const ROOMS = ['sala calma', 'microfone sem graves', 'sala com ruído e zumbido', 'ruído forte']

/** Várias palhetas na mesma sala, com forças um pouco diferentes. */
function together(midis: number[], c: Condition, seed: number): Float32Array {
  const parts = midis.map((m, i) => room('palheta', m, [], c, seed + i * 7793, RATE, 0.7))
  const out = new Float32Array(parts[0]!.length)
  parts.forEach((p, i) => { const gain = 1 - 0.35 * (((seed >> 3) + i * 3) % 7) / 7; for (let k = 0; k < out.length; k++) out[k]! += (p[k]! * gain) / Math.sqrt(midis.length) })
  return out
}

function first(inst: Instrument, sound: Float32Array, chord: number[], others: number[][], c: Condition): Heard | undefined {
  const audio = new Float32Array(CHORD_WINDOW + sound.length)
  audio.set(sound, CHORD_WINDOW)
  const listener = new Listener(inst, 0.05 * 10 ** (-c.snr / 20) * 0.9)
  listener.wanted = { chord, others }
  for (let end = CHORD_WINDOW; end <= audio.length; end += 1600) {
    const { steady } = listener.push(audio.subarray(end - CHORD_WINDOW, end), RATE, (end / RATE) * 1000)
    if (steady) return steady
  }
}

const midisOf = (p: Play) => p.chord!.map((v) => v.midi)
/** Os acordes diferentes de cada exercício do instrumento. */
export function setsOf(inst: Instrument): number[][][] {
  return drillsOf(inst.id).filter((d) => d.notes.includes('+')).map((d) => [...new Map(playsOf(inst, d.notes).filter((p) => p.chord).map((p) => [chordKey(midisOf(p)), midisOf(p)])).values()])
}

export function measure(inst: Instrument, name: string, repeat: number) {
  const c = CONDITIONS[name]!
  const count = { certo: [0, 0], falta: [0, 0], sobra: [0, 0], outro: [0, 0] } as Record<string, [number, number]>
  const misses: string[] = []
  const add = (kind: string, good: boolean, note: string) => {
    count[kind]![1]++
    if (good) count[kind]![0]++
    else misses.push(`${kind} ${note}`)
  }
  const show = (h?: Heard) => (h?.kind === 'chord' ? `${h.midis}|falta ${h.missing}|sobra ${h.extra}${h.instead ? '|outro' : ''}` : (h?.kind ?? 'nada'))
  const seen = new Set<number>()
  for (const set of setsOf(inst)) for (const chord of set) {
    if (seen.has(chordKey(chord))) continue
    seen.add(chordKey(chord))
    const others = set.filter((o) => o !== chord)
    for (let r = 0; r < repeat; r++) {
      const seed = 9001 * (r + 1) + chordKey(chord) % 9973
      const right = first(inst, together(chord, c, seed), chord, others, c)
      add('certo', right?.kind === 'chord' && !right.missing.length && right.extra === null, `${chord} -> ${show(right)}`)
      const gone = chord[r % chord.length]!
      const less = first(inst, together(chord.filter((m) => m !== gone), c, seed + 1), chord, others, c)
      add('falta', less?.kind === 'chord' ? less.missing.includes(gone) || Boolean(less.instead) : less?.kind === 'unclear' || !less, `${chord} sem ${gone} -> ${show(less)}`)
      // A vizinha que entra sem querer: meio tom ou um tom acima da nota mais aguda.
      const [, high] = range(inst)
      const more = Math.max(...chord) + 1 + (r % 2)
      if (more <= high) {
        const plus = first(inst, together([...chord, more], c, seed + 2), chord, others, c)
        add('sobra', plus?.kind !== 'chord' || plus.extra !== null || plus.missing.length > 0, `${chord} com ${more} -> ${show(plus)}`)
      }
      if (others.length) {
        const other = others[r % others.length]!
        const swap = first(inst, together(other, c, seed + 3), chord, others, c)
        add('outro', swap?.kind !== 'chord' || swap.instead !== undefined || swap.missing.length > 0 || swap.extra !== null, `${chord} tocou ${other} -> ${show(swap)}`)
      }
    }
  }
  return { rates: Object.fromEntries(Object.entries(count).map(([k, [a, b]]) => [k, b ? a / b : 1])) as Record<string, number>, misses }
}

export const INSTRUMENTS: Instrument[] = [{ id: 'escaleta', keys: 37 }, ...HARP_KEYS.map((k): Instrument => ({ id: 'gaita', harp: buildHarp(k) }))]

if (process.argv[1] === import.meta.filename) {
  const repeat = Number(process.argv[2] ?? 4)
  const only = process.argv[3]
  // Um processo por instrumento, quatro de cada vez.
  const queue = only === undefined ? INSTRUMENTS.map((_, i) => i) : []
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) await new Promise((done) => fork(process.argv[1]!, [String(repeat), String(queue.shift())]).once('exit', done))
  }))
  for (const inst of only === undefined ? [] : [INSTRUMENTS[Number(only)]!]) for (const name of ROOMS) {
    const { rates, misses } = measure(inst, name, repeat)
    console.log((inst.id === 'gaita' ? `gaita ${inst.harp.key}` : inst.id).padEnd(9), name.padEnd(26), Object.entries(rates).map(([k, v]) => `${k} ${(100 * v).toFixed(0)}%`).join('  '), ' ', misses.slice(0, 3).join(' ; '))
  }
}
