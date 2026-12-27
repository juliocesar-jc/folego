import type { Chord, SongNote } from '../music/song.ts'
import { ImportError, type Tune } from './tune.ts'

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const SHARP_ORDER = 'FCGDAEB'
const FIFTHS: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 }
const MODES: Record<string, number> = { maj: 0, ion: 0, m: -3, min: -3, aeo: -3, mix: -1, dor: -2, phr: -4, lyd: 1, loc: -5 }

function signature(key: string): Record<string, number> {
  const m = /^([A-G])([#b]?)\s*([a-z]*)/i.exec(key.trim())
  if (!m) return {}
  const mode = m[3]!.toLowerCase()
  const count = FIFTHS[m[1]!.toUpperCase()]! + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) + (MODES[mode === 'm' ? 'm' : mode.slice(0, 3)] ?? 0)
  const letters = count > 0 ? SHARP_ORDER.slice(0, count) : [...SHARP_ORDER].toReversed().slice(0, -count).join('')
  return Object.fromEntries([...letters].map((l) => [l, Math.sign(count)]))
}

function fraction(text: string): number {
  if (!text) return 1
  const m = /^(\d*)(\/*)(\d*)$/.exec(text)
  if (!m) return 1
  const top = m[1] ? Number(m[1]) : 1
  return m[2] ? top / (m[3] ? Number(m[3]) : 2 ** m[2].length) : top
}

const meterOf = (text: string): [number, number] => {
  if (text.startsWith('C|')) return [2, 2]
  const m = /(\d+)\s*\/\s*(\d+)/.exec(text)
  return m ? [Number(m[1]), Number(m[2])] : [4, 4]
}

const TOKEN = /"([^"]*)"|!([^!]*)!|\{[^}]*\}|\[([A-Za-z]):([^\]]*)\]|\[(?=[\^_=A-Ga-g])([^\]]*)\]([\d/]*)|(\((\d)(?::\d*)*)|([\^_=]{0,2})([A-Ga-gzx])([,']*)([\d/]*)|([<>]+)|(-)|(:*\|[|\]:]*|\[\||:+)(?:\s*\[?(\d))?|\[(\d)|./g

/** Lê a primeira melodia de um texto ABC. Repetições tocam uma vez só, com a última casa. */
export function readAbc(source: string): Tune {
  const lines = source.replace(/\r/g, '').split('\n')
  let from = lines.findIndex((l) => /^X:/.test(l))
  if (from < 0) from = 0
  let title = ''
  let author = ''
  let meter: [number, number] = [4, 4]
  let unit = 0
  let tempo = ''
  let key = ''
  let voice: string | null = null
  let skip = false
  const body: string[] = []
  for (const [i, raw] of lines.slice(from).entries()) {
    const line = raw.replace(/(^|[^\\])%.*$/, '$1')
    if (i > 0 && /^X:/.test(line)) break
    const field = /^([A-Za-z]):\s*(.*)$/.exec(line)
    if (!field) {
      if (key && line.trim() && !skip) body.push(line.replace(/\\\s*$/, ''))
      continue
    }
    const [, name, value] = field as unknown as [string, string, string]
    if (name === 'T' && !title) title = value.trim()
    else if (name === 'C' && !author) author = value.trim()
    else if (name === 'M' && !body.length) meter = meterOf(value)
    else if (name === 'L' && !body.length) unit = fraction(value.trim())
    else if (name === 'Q') tempo = value
    else if (name === 'K') {
      if (body.length) body.push(`[K:${value}]`)
      else key = value || 'C'
    } else if (name === 'V') {
      const id = value.trim().split(/\s/)[0]!
      if (key) voice ??= id
      skip = voice !== null && id !== voice
    }
  }
  if (!key) throw new ImportError('Não encontrei uma música em ABC neste texto. Falta a linha "K:" com o tom.')
  const beatsPerBar = (meter[0] * 4) / meter[1]
  if (!unit) unit = meter[0] / meter[1] < 0.75 ? 1 / 16 : 1 / 8
  const base = unit * 4

  const notes: SongNote[] = []
  const chords: Chord[] = []
  let sign = signature(key)
  let bar: Record<string, number> = {}
  let at = 0
  let tuplet = { left: 0, factor: 1 }
  let broken = 1
  let tie = false
  /** Primeira casa: descartada quando existe outra. */
  let ending: { notes: number; chords: number; at: number } | null = null

  const add = (pitches: number[], length: number) => {
    let beats = length * base * broken
    broken = 1
    if (tuplet.left > 0) {
      beats *= tuplet.factor
      tuplet.left--
    }
    const last = notes.at(-1)
    if (pitches.length) {
      const midi = Math.max(...pitches)
      if (tie && last?.midi === midi) last.beats += beats
      else notes.push({ midi, start: at, beats })
    }
    tie = false
    at += beats
  }
  const height = (accidental: string, letter: string, octave: string) => {
    const step = letter.toUpperCase()
    const place = step + octave + (letter === step ? '' : "'")
    if (accidental) bar[place] = accidental === '=' ? 0 : (accidental[0] === '^' ? 1 : -1) * accidental.length
    const shift = bar[place] ?? sign[step] ?? 0
    const marks = [...octave].reduce((n, c) => n + (c === "'" ? 1 : -1), 0)
    return 60 + STEP[step]! + (letter === step ? 0 : 12) + marks * 12 + shift
  }
  const endingAt = (n: string) => {
    if (n === '1') ending = { notes: notes.length, chords: chords.length, at }
    else if (ending) {
      notes.length = ending.notes
      chords.length = ending.chords
      at = ending.at
      ending = null
    }
  }

  for (const m of body.join('\n').matchAll(TOKEN)) {
    const [, quoted, , inline, value, group, groupLength, tupletMark, tupletSize, accidental, letter, octave, length, arrows, tieMark, barMark, barEnding, loneEnding] = m
    if (quoted !== undefined) {
      const name = /^([A-G][#b]?)(m(?!aj))?[^/]*?(7)?/.exec(quoted)
      if (name) chords.push({ name: name[1]! + (name[2] ? 'm' : '') + (/7/.test(quoted) && !/maj/i.test(quoted) ? '7' : ''), start: at, beats: 0 })
    } else if (inline) {
      if (inline === 'K') sign = signature(value!)
    } else if (group !== undefined) {
      const pitches = [...group.matchAll(/([\^_=]{0,2})([A-Ga-g])([,']*)([\d/]*)/g)]
      add(pitches.map((p) => height(p[1]!, p[2]!, p[3]!)), fraction(groupLength ?? '') * fraction(pitches[0]?.[4] ?? ''))
    } else if (tupletMark) {
      const n = Number(tupletSize)
      tuplet = { left: n, factor: ({ 2: 1.5, 3: 2 / 3, 4: 0.75, 6: 1 / 3 } as Record<number, number>)[n] ?? 2 / n }
    } else if (letter) {
      const rest = letter === 'z' || letter === 'x'
      add(rest ? [] : [height(accidental ?? '', letter, octave ?? '')], fraction(length ?? ''))
    } else if (arrows) {
      // "A>B" pontua a primeira e encurta a segunda.
      const strong = 2 - 0.5 ** arrows.length
      const weak = 0.5 ** arrows.length
      const last = notes.at(-1)
      const factor = arrows[0] === '>' ? strong : weak
      if (last) {
        at += last.beats * (factor - 1)
        last.beats *= factor
      }
      broken = 2 - factor
    } else if (tieMark) tie = true
    else if (barMark) {
      bar = {}
      if (barEnding) endingAt(barEnding)
    } else if (loneEnding) endingAt(loneEnding)
  }
  if (notes.length < 2) throw new ImportError('Não encontrei notas neste texto ABC.')

  // Compasso inicial incompleto: a música entra depois de uma pausa.
  const firstBar = /^[^|]*/.exec(body.join(' ').replace(/^\s*\|[:|]*/, ''))![0]
  const lead = pickup(firstBar, base, beatsPerBar)
  for (const n of [...notes, ...chords]) n.start += lead
  chords.forEach((c, i) => { c.beats = Math.max(0.5, (chords[i + 1]?.start ?? at + lead) - c.start) })

  const q = /(?:(\d+)\/(\d+)\s*=\s*)?(\d+)/.exec(tempo)
  const compound = meter[1] === 8 && meter[0] % 3 === 0 && meter[0] > 3
  const bpm = q ? Number(q[3]) * (q[1] ? (4 * Number(q[1])) / Number(q[2]) : compound ? 1.5 : 1) : compound ? 150 : 110
  return { title, author, bpm, beatsPerBar, ...(compound ? { pulse: 1.5 } : {}), parts: [{ name: 'Melodia', notes }], chords: chords.filter((c) => c.beats > 0) }
}

function pickup(first: string, base: number, beatsPerBar: number): number {
  let beats = 0
  let tuplet = 0
  for (const m of first.replace(/"[^"]*"|!.*?!|\{[^}]*\}|\[[A-Z]:[^\]]*\]/g, '').matchAll(/\((\d)|\[[^\]]*\]([\d/]*)|[\^_=]{0,2}[A-Ga-gzx][,']*([\d/]*)/g)) {
    if (m[1]) tuplet = Number(m[1])
    else {
      beats += fraction(m[2] ?? m[3] ?? '') * base * (tuplet > 0 ? 2 / 3 : 1)
      tuplet--
    }
  }
  const missing = beatsPerBar - beats
  return beats > 0 && missing > 0.05 && missing < beatsPerBar ? missing : 0
}
