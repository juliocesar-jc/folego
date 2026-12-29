export interface SongNote {
  /** Altura escrita. Na gaita, é a altura no modelo em Dó. */
  midi: number
  /** Em tempos, a partir do começo da música. */
  start: number
  beats: number
  /** Posição na gaita, quando veio de uma tablatura: não é recalculada. */
  tab?: string
}

export interface Chord {
  name: string
  start: number
  beats: number
}

export type Style = 'infantil' | 'brasileira' | 'folk' | 'classica' | 'celta' | 'blues' | 'natal' | 'hinos' | 'dancas' | 'propria'

export const STYLES: Record<Style, string> = {
  infantil: 'Infantis', brasileira: 'Brasileiras', folk: 'Folk', classica: 'Clássicas', celta: 'Celtas', blues: 'Blues', natal: 'Natal', hinos: 'Hinos', dancas: 'Danças antigas', propria: 'Minhas',
}

export type Level = 0 | 1 | 2 | 3 | 4 | 5

export interface Song {
  id: string
  title: string
  author: string
  /** Por que pode vir no app, ou de onde a pessoa trouxe. */
  origin: string
  style: Style
  bpm: number
  beatsPerBar: number
  /** Semínimas por batida do metrônomo em compasso composto: 1,5 em 6/8. */
  pulse?: number
  notes: SongNote[]
  chords: Chord[]
  beats: number
  /** Adicionada pela pessoa: fica só na conta dela. */
  own?: boolean
  /** Segunda posição: o 2 aspirado vem antes do 3 soprado. */
  cross?: boolean
}

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "F#5", "Bb4" ou "C5" em número MIDI. */
export function pitch(token: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(token)
  if (!m) throw new Error(`Nota inválida: ${token}`)
  return (Number(m[3]) + 1) * 12 + LETTERS[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
}

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
export const pitchName = (midi: number) => `${SHARPS[midi % 12]}${Math.floor(midi / 12) - 1}`

export interface SongSource extends Omit<Song, 'notes' | 'chords' | 'beats'> {
  /** Compassos separados por |. Cada nota é "C5" (um tempo) ou "C5:2". Pausa é "r"; "_:2" prolonga a anterior. */
  melody: string
  /** Um acorde por compasso; "G7/C" divide o compasso ao meio. Vazio quando não há acompanhamento. */
  harmony?: string
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.01

export function parseSong({ melody, harmony, ...info }: SongSource): Song {
  const notes: SongNote[] = []
  const bars = melody.trim().split('|').map((b) => b.trim().split(/\s+/))
  bars.forEach((bar, i) => {
    let at = i * info.beatsPerBar
    for (const item of bar) {
      const [name, length = '1'] = item.split(':') as [string, string?]
      const beats = Number(length)
      if (name === '_') notes.at(-1)!.beats += beats
      else if (name !== 'r') notes.push({ midi: pitch(name), start: at, beats })
      at += beats
    }
    if (!near(at, (i + 1) * info.beatsPerBar)) throw new Error(`${info.id}: compasso ${i + 1} incompleto`)
  })
  const names = harmony?.trim().split(/\s+/) ?? []
  if (names.length && names.length !== bars.length) throw new Error(`${info.id}: ${names.length} acordes para ${bars.length} compassos`)
  const chords = names.flatMap((bar, i) => {
    const parts = bar.split('/')
    const beats = info.beatsPerBar / parts.length
    return parts.map((name, j) => ({ name, start: i * info.beatsPerBar + j * beats, beats }))
  })
  return { ...info, notes, chords: chords.filter((c) => c.name !== '-'), beats: bars.length * info.beatsPerBar }
}

export const barsOf = (song: Pick<Song, 'beats' | 'beatsPerBar'>) => Math.ceil(song.beats / song.beatsPerBar - 0.01)

/** Recorte de compassos, com o tempo recomeçando do zero. */
export function sliceBars<T extends Pick<Song, 'notes' | 'chords' | 'beats' | 'beatsPerBar'> & { voices?: { notes: { start: number }[] }[] }>(song: T, fromBar: number, toBar: number): T {
  const from = fromBar * song.beatsPerBar
  const to = Math.min(song.beats, toBar * song.beatsPerBar)
  const cut = <N extends { start: number }>(items: N[]) =>
    items.filter((n) => n.start >= from && n.start < to).map((n) => ({ ...n, start: n.start - from }))
  return { ...song, notes: cut(song.notes), chords: cut(song.chords), beats: to - from, ...(song.voices ? { voices: song.voices.map((v) => ({ ...v, notes: cut(v.notes) })) } : {}) }
}

const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

/** Cifra na altura do instrumento, com sinais tipográficos. */
export function chordName(name: string, shift: number, flats: boolean): string {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name)
  if (!m) return name
  const root = (LETTERS[m[1]!]! + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + shift + 24) % 12
  return ((flats ? FLATS : SHARPS)[root]! + m[3]).replace('#', '♯').replace(/^([A-G])b/, '$1♭')
}

const FLAT_MAJOR = new Set([0, 1, 3, 5, 8, 10])
const FLAT_MINOR = new Set([0, 2, 3, 5, 7, 10])
/** Se os acordes do tom se escrevem com bemóis. `home` é o acorde de repouso, em Dó. */
export function flatsInKey(home: string, shift: number): boolean {
  const root = pitch(`${/^[A-G][#b]?/.exec(home)![0]}4`)
  return (/^[A-G][#b]?m(?!aj)/.test(home) ? FLAT_MINOR : FLAT_MAJOR).has((((root + shift) % 12) + 12) % 12)
}
