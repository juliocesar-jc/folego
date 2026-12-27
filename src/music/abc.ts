import type { Arrangement } from './arrange.ts'
import { findKey } from './harmonize.ts'
import type { InstrumentId } from './instrument.ts'
import type { Song } from './song.ts'

const MAJOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
/** Sustenidos (positivos) ou bemóis (negativos) da armadura de cada tom maior. */
const SIGNATURE = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]
const STEPS = [['C', 0], ['D', 2], ['E', 4], ['F', 5], ['G', 7], ['A', 9], ['B', 11]] as const
const SHARP_ORDER = 'FCGDAEB'

const close = (a: number, b: number) => Math.abs(a - b) < 0.02

/** Partitura em ABC para o desenho na tela. Nulo quando o ritmo não cabe em figuras simples. */
export function toAbc(song: Song, a: Arrangement, inst: InstrumentId): string | null {
  const { root, minor } = findKey({ ...song, notes: a.notes.map((n) => ({ midi: n.midi, start: n.start, beats: n.beats })) })
  const tonic = (root + (minor ? 3 : 0)) % 12
  const count = SIGNATURE[tonic]!
  const altered = (letter: string) => {
    const at = SHARP_ORDER.indexOf(letter)
    return count > at ? 1 : count < 0 && 6 - at < -count ? -1 : 0
  }
  // A flauta soprano soa uma oitava acima do que se escreve.
  const written = inst === 'flauta' ? -12 : 0

  const head = `X:1\nL:1/16\nM:${song.pulse ? `${a.beatsPerBar * 2}/8` : `${a.beatsPerBar}/4`}\nK:${MAJOR[tonic]}\n`
  const bars: string[] = []
  let bar = ''
  let state = new Map<string, number>()
  let at = 0
  const closeBar = () => {
    bars.push(bar.trim())
    bar = ''
    state = new Map()
  }
  const name = (midi: number): string => {
    const pc = ((midi % 12) + 12) % 12
    const natural = STEPS.find(([l, s]) => (s + altered(l) + 12) % 12 === pc)
    const [letter, step] = natural ?? STEPS.find(([, s]) => (s + (count < 0 ? -1 : 1) + 12) % 12 === pc)!
    const accidental = natural ? altered(letter) : count < 0 ? -1 : 1
    const octave = Math.floor((midi - accidental - step) / 12) - 1
    const key = letter + octave
    const now = state.get(key) ?? altered(letter)
    state.set(key, accidental)
    const sign = now === accidental ? '' : accidental === 1 ? '^' : accidental === -1 ? '_' : '='
    const pitch = octave >= 5 ? letter.toLowerCase() + "'".repeat(octave - 5) : letter + ','.repeat(4 - octave)
    return sign + pitch
  }
  const put = (midi: number | null, beats: number): boolean => {
    let left = beats
    while (left > 0.02) {
      const room = a.beatsPerBar - (at % a.beatsPerBar)
      const part = Math.min(left, room)
      const units = part * 4
      if (!close(units, Math.round(units)) || units < 0.9) return false
      const tie = midi !== null && left - part > 0.02 ? '-' : ''
      bar += `${midi === null ? 'z' : name(midi)}${Math.round(units)}${tie}`
      at += part
      left -= part
      if (close(at % a.beatsPerBar, 0) || close(at % a.beatsPerBar, a.beatsPerBar)) {
        at = Math.round(at)
        closeBar()
      } else if (close(at, Math.round(at))) bar += ' '
    }
    return true
  }
  for (let i = 0; i < a.notes.length; i++) {
    const n = a.notes[i]!
    if (n.start - at > 0.02 && !put(null, n.start - at)) return null
    const trio = a.notes.slice(i, i + 3)
    if (trio.length === 3 && trio.every((x) => close(x.beats, 1 / 3)) && close(at, Math.round(at))) {
      bar += `(3${trio.map((x) => `${name(x.midi + written)}2`).join('')} `
      at = Math.round(at) + 1
      i += 2
      if (close(at % a.beatsPerBar, 0)) closeBar()
    } else if (!put(n.midi + written, n.beats)) return null
  }
  if (a.beats - at > 0.02 && !put(null, a.beats - at)) return null
  if (bar) closeBar()
  const lines: string[] = []
  for (let i = 0; i < bars.length; i += 4) lines.push(`${bars.slice(i, i + 4).join(' | ')} |`)
  return head + lines.join('\n') + ']'
}
