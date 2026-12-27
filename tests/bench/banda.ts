import type { Song, SongNote } from '../../src/music/song.ts'
import { random } from '../synth.ts'

/** Escreve arquivos MIDI de banda com uma melodia conhecida: assim dá para contar quantas vezes o app acha a faixa certa. */
export interface Track {
  name: string
  program: number
  notes: (SongNote & { loud?: number })[]
  drums?: boolean
}

const TICKS = 480
const bytes = (s: string) => [...new TextEncoder().encode(s)]
const u32 = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]
function vlq(n: number): number[] {
  const out = [n & 127]
  for (n >>= 7; n > 0; n >>= 7) out.unshift((n & 127) | 128)
  return out
}
const meta = (type: number, data: number[]) => [0xff, type, ...vlq(data.length), ...data]

export interface MidiOptions {
  title?: string
  bpm?: number
  per?: number
  /** Tudo em uma trilha, separado só por canal. */
  single?: boolean
  /** Posições das sílabas, em tempos. */
  words?: number[]
}

export function writeMidi(tracks: Track[], { title = '', bpm = 100, per = 4, single = false, words = [] }: MidiOptions = {}): Uint8Array<ArrayBuffer> {
  type Event = { at: number; order: number; data: number[] }
  let next = 0
  const events = tracks.map((t): Event[] => {
    const channel = t.drums ? 9 : (next === 9 ? ++next : next, next++ % 16)
    return [
      { at: 0, order: 0, data: [0xc0 | channel, t.program] },
      ...t.notes.flatMap((n) => {
        const [from, to] = [Math.round(n.start * TICKS), Math.round((n.start + n.beats) * TICKS)]
        return [{ at: from, order: 2, data: [0x90 | channel, n.midi, n.loud ?? 80] }, { at: Math.max(from + 10, to), order: 1, data: [0x80 | channel, n.midi, 0] }]
      }),
    ]
  })
  const micro = Math.round(60_000_000 / bpm)
  const head: Event[] = [
    ...(title ? [{ at: 0, order: -1, data: meta(3, bytes(title)) }] : []),
    { at: 0, order: 0, data: meta(0x51, [micro >> 16, (micro >> 8) & 255, micro & 255]) },
    { at: 0, order: 0, data: meta(0x58, [per, 2, 24, 8]) },
    ...words.map((w) => ({ at: Math.round(w * TICKS), order: 0, data: meta(5, bytes('la ')) })),
  ]
  const chunk = (list: Event[]) => {
    let last = 0
    const body: number[] = []
    for (const e of list.toSorted((a, b) => a.at - b.at || a.order - b.order)) {
      body.push(...vlq(e.at - last), ...e.data)
      last = e.at
    }
    body.push(0, ...meta(0x2f, []))
    return [...bytes('MTrk'), ...u32(body.length), ...body]
  }
  const chunks = single
    ? [chunk([...head, ...events.flat()])]
    : [chunk(head), ...tracks.map((t, i) => chunk([{ at: 0, order: -1, data: meta(3, bytes(t.name)) }, ...events[i]!]))]
  return new Uint8Array([...bytes('MThd'), ...u32(6), 0, single ? 0 : 1, 0, chunks.length, TICKS >> 8, TICKS & 255, ...chunks.flat()])
}

const ROOTS: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, 'D#': 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, Ab: 8, 'G#': 8, A: 9, Bb: 10, 'A#': 10, B: 11 }
const tones = (name: string) => {
  const root = ROOTS[/^[A-G][#b]?/.exec(name)![0]]!
  return [root, root + (/m(?!aj)/.test(name) ? 3 : 4), root + 7]
}

export interface Band {
  file: Uint8Array<ArrayBuffer>
  /** A melodia como foi escrita no arquivo, já no tom e na oitava sorteados. */
  truth: SongNote[]
  /** Melodia e acordes na mesma faixa, como em um arranjo de piano. */
  merged: boolean
}

const SAID = ['Melody', 'Vocals', 'Voz', 'Lead Vocal', 'Melodia', 'VOCAL', 'Vocal Melody', 'Canto']
const MUTE = ['', '', 'Track 1', 'Staff', 'untitled', 'MIDI out', 'Instrument 4', 'A.Piano 1', 'Synth Lead', 'Flute', 'Harmonica', 'Alto Sax', 'Electric Piano', 'Nylon Guitar']
const LEADS = [52, 53, 54, 80, 81, 73, 65, 66, 56, 40, 0, 0, 4, 24, 11, 26, 22, 71, 68, 12]

/** Uma música do acervo com banda: tom, oitava, arranjo, nomes e timbres sorteados. `other` empresta o solo. */
export function band(song: Song, other: Song, seed: number, blind = false): Band {
  const rand = random(seed)
  const one = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!
  const maybe = (p: number) => rand() < p
  const per = song.beatsPerBar
  const intro = Math.floor(rand() * 5) * per
  const middle = song.notes.map((n) => n.midi).toSorted((a, b) => a - b)[song.notes.length >> 1]!
  const merged = maybe(0.12)
  // Em um arranjo de piano a melodia fica por cima dos acordes. Voz grave, média ou aguda: em metade dos arquivos o acompanhamento toca acima dela.
  const shift = Math.round(merged ? 68 + rand() * 10 : 52 + rand() * 26) - middle
  const key = ((shift % 12) + 12) % 12
  const jitter = maybe(0.5) ? 0.03 : 0
  const human = () => (rand() - 0.5) * 2 * jitter
  const force = 55 + rand() * 45
  const truth = song.notes.map((n): SongNote => ({ midi: n.midi + shift, start: Math.max(0, n.start + intro + human()), beats: n.beats * (0.75 + rand() * 0.25) }))
  const melody = truth.map((n) => ({ ...n, loud: Math.round(Math.min(127, force + rand() * 16)) }))
  const end = song.beats + intro
  const chordAt = (at: number) => tones((song.chords.findLast((c) => c.start <= Math.max(0, at - intro) + 0.01) ?? song.chords[0] ?? { name: 'C' }).name).map((t) => (t + key) % 12)
  const near = (pc: number, base: number) => base + ((((pc - base) % 12) + 12) % 12)
  const spread = (step: number, make: (at: number, i: number) => (SongNote | null)[], from = 0, to = end) => {
    const out: (SongNote & { loud: number })[] = []
    const level = 45 + rand() * 45
    for (let at = from, i = 0; at < to - 0.01; at += step, i++) out.push(...make(at, i).filter((n) => n !== null).map((n) => ({ ...n, start: Math.max(0, n.start + human()), loud: Math.round(level + rand() * 16) })))
    return out
  }
  const comp = (base: number, step: number, off = 0) => spread(step, (at) => chordAt(at).map((pc) => ({ midi: near(pc, base), start: at + off, beats: step * 0.8 - off })))
  const bass = () => spread(one([1, 2, 0.5, per]), (at, i) => [{ midi: near(chordAt(at)[i % 4 === 3 ? 2 : 0]!, 33), start: at, beats: 0.45 }])
  const arpeggio = (base: number) => {
    const step = one([0.25, 0.5, 0.5])
    return spread(step, (at, i) => [{ midi: near(chordAt(at)[[0, 1, 2, 1][i % 4]!]!, base + (i % 8 > 3 ? 7 : 0)), start: at, beats: step }])
  }
  const held = (base: number) => spread(per, (at) => [{ midi: near(chordAt(at)[1]!, base), start: at, beats: per * 0.98 }])
  const riff = () => {
    const notes = Array.from({ length: 5 }, () => [one([0, 3, 5, 7, 10]), one([0, 0.5, 1, 1.5, 2, 2.5, 3])] as const)
    const base = 55 + Math.floor(rand() * 20)
    return spread(4, (at) => notes.map(([p, o]) => ({ midi: near(key, base) + p, start: at + o, beats: 0.4 })))
  }
  const solo = () => {
    // Um solo no meio, quando a voz descansa, com a melodia de outra música.
    const from = intro + Math.floor(song.beats / per / 2) * per
    const lift = 72 + Math.floor(rand() * 10) - other.notes[0]!.midi
    return other.notes.filter((n) => n.start < 6 * per).map((n) => ({ ...n, midi: n.midi + lift, start: from + n.start, loud: 95 }))
  }
  const second = () => {
    const gap = one([-3, -4, -5, -9, 3, 4])
    const part = maybe(0.5) ? melody : melody.filter((n) => Math.floor(n.start / (per * 4)) % 2 === 1)
    return part.map((n) => ({ ...n, midi: n.midi + gap, loud: Math.max(30, n.loud - 14) }))
  }
  const named = (names: string[], program: number, notes: Track['notes']): Track => ({ name: blind || maybe(0.4) ? one(MUTE) : one(names), program: maybe(0.12) ? 0 : program, notes })

  const lead: Track = { name: blind || maybe(0.5) ? one(MUTE) : one(SAID), program: one(LEADS), notes: melody }
  if (merged) lead.notes = [...melody, ...(maybe(0.5) ? comp(48, one([1, 2])) : arpeggio(45))].filter((n, _, all) => !all.some((o) => o !== n && o.midi === n.midi && Math.abs(o.start - n.start) < 0.05 && o.beats > n.beats))
  const rest = [
    ...(maybe(0.85) ? [named(['Bass', 'Baixo', 'Fingered Bass'], one([32, 33, 34, 35, 38]), bass())] : []),
    ...(!merged && maybe(0.8) ? [named(['Piano', 'Rhythm Guitar', 'Violão', 'Chords'], one([0, 4, 24, 25, 27]), comp(one([48, 55, 60, 67]), one([1, 2, per]), maybe(0.3) ? 0.5 : 0))] : []),
    ...(maybe(0.4) ? [named(['Guitar 2', 'Harp', 'Arpeggio'], one([24, 25, 46, 6]), arpeggio(one([48, 60, 67, 72])))] : []),
    ...(maybe(0.45) ? [named(['Strings', 'Pad', 'Cordas'], one([48, 49, 50, 89, 91]), maybe(0.5) ? comp(60, per) : held(one([67, 72, 79, 84])))] : []),
    ...(maybe(0.35) ? [named(['Backing Vocals', 'Voz 2', 'Harmony'], one([52, 53, 65, 61]), second())] : []),
    ...(maybe(0.3) ? [named(['Lead Guitar', 'Solo', 'Sax Solo'], one([29, 30, 65, 56]), solo())] : []),
    ...(maybe(0.3) ? [named(['Riff', 'Clean Guitar', 'Brass'], one([27, 28, 61, 62]), riff())] : []),
  ].filter((t) => t.notes.length)
  const drums: Track = { name: 'Drums', program: 0, drums: true, notes: spread(0.5, (at, i) => [{ midi: [36, 42, 38, 42][i % 4]!, start: at, beats: 0.2 }]) }
  const tracks = [lead, ...rest, ...(maybe(0.8) ? [drums] : [])]
  // A melodia nem sempre é a primeira faixa.
  for (let i = tracks.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[tracks[i], tracks[j]] = [tracks[j]!, tracks[i]!]
  }
  const words = !blind && maybe(0.25) ? melody.filter(() => maybe(0.85)).map((n) => n.start) : []
  return { file: writeMidi(tracks, { title: song.title, bpm: song.bpm, per: per === 3 ? 3 : 4, single: maybe(0.12), words }), truth, merged }
}

/** Fração da melodia que aparece nas notas encontradas, e fração delas que é melodia. */
export function overlap(found: SongNote[], truth: SongNote[]): { recall: number; precision: number } {
  const near = (a: SongNote, b: SongNote) => a.midi === b.midi && Math.abs(a.start - b.start) < 0.13
  const hits = truth.filter((t) => found.some((f) => near(f, t))).length
  return { recall: hits / Math.max(1, truth.length), precision: found.filter((f) => truth.some((t) => near(f, t))).length / Math.max(1, found.length) }
}
