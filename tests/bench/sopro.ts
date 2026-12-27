/**
 * Mede o reconhecimento da flauta e da escaleta, nota por nota, nas mesmas salas da gaita.
 * Uso: node tests/bench/sopro.ts [amostras por nota]
 */
import { Listener, WINDOW } from '../../src/audio/listener.ts'
import { range, type Instrument } from '../../src/music/instrument.ts'
import { noteName } from '../../src/music/notes.ts'
import { CONDITIONS, room } from './scenarios.ts'

const RATE = 48000

/** Fração de notas em que a primeira leitura firme é a nota tocada. */
export function measure(inst: Instrument, name: string, repeat: number) {
  const condition = CONDITIONS[name]!
  const [low, high] = range(inst)
  const misses: string[] = []
  let count = 0
  for (let midi = low; midi <= high; midi++) {
    for (let r = 0; r < repeat; r++) {
      const sound = room(inst.id === 'flauta' ? 'flauta' : 'palheta', midi, [], condition, 6007 * (r + 1) + midi * 97)
      const audio = new Float32Array(WINDOW + sound.length)
      audio.set(sound, WINDOW)
      const listener = new Listener(inst, 0.05 * 10 ** (-condition.snr / 20) * 0.9)
      let first
      for (let end = WINDOW; end <= audio.length && !first; end += 1600) {
        first = listener.push(audio.subarray(end - WINDOW, end), RATE, (end / RATE) * 1000).steady ?? undefined
      }
      count++
      if (first?.kind !== 'note' || first.midi !== midi) {
        misses.push(`${noteName(midi).letter}${Math.floor(midi / 12) - 1}->${first?.kind === 'note' ? noteName(first.midi).letter + (Math.floor(first.midi / 12) - 1) : (first?.kind ?? 'nada')}`)
      }
    }
  }
  return { rate: 1 - misses.length / count, misses }
}

/** Vizinha vazando só existe na gaita. */
export const ROOMS = Object.keys(CONDITIONS).filter((n) => CONDITIONS[n]!.leak <= -50 || n === 'tudo junto')

if (process.argv[1] === import.meta.filename) {
  const repeat = Number(process.argv[2] ?? 4)
  for (const inst of [{ id: 'flauta', system: 'german' }, { id: 'escaleta', keys: 37 }] as Instrument[]) {
    for (const name of ROOMS) {
      const { rate, misses } = measure(inst, name, repeat)
      console.log(`${inst.id.padEnd(9)} ${name.padEnd(26)} ${(100 * rate).toFixed(1)}%  ${misses.slice(0, 14).join(' ')}`)
    }
  }
}
