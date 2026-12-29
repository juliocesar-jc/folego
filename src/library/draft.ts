import type { Why } from '../audio/melody.ts'
import { harmonize } from '../music/harmonize.ts'
import type { Song, SongNote } from '../music/song.ts'

/** Uma nota ou pausa em edição. A posição no tempo sai da ordem. */
export interface Item {
  midi: number | null
  beats: number
  tab?: string
  /** Só em nota escutada: confiança de 0 a 1 (some depois de conferida), segunda altura, motivo da dúvida. */
  sure?: number
  other?: number
  why?: Why
  /** Trecho da gravação, em segundos. O som em si fica em `recording.ts`, só na memória. */
  heard?: [number, number]
}

export interface Draft {
  id: string
  title: string
  author: string
  origin: string
  bpm: number
  beatsPerBar: number
  pulse?: number
  items: Item[]
}

export const newId = () => `minha-${crypto.randomUUID()}`

/** Nome e autor de uma música que a pessoa escolheu na busca. */
export interface About {
  title: string
  author: string
}

export const blankDraft = (origin: string, items: Item[] = [], bpm = 90, about: About = { title: '', author: '' }): Draft => ({
  id: newId(), ...about, origin, bpm, beatsPerBar: 4, items,
})

export function itemsOf(notes: SongNote[]): Item[] {
  const items: Item[] = []
  let at = 0
  for (const { midi, start, beats, tab } of notes) {
    if (start - at > 0.05) items.push({ midi: null, beats: start - at })
    items.push({ midi, beats, ...(tab ? { tab } : {}) })
    at = start + beats
  }
  return items
}

export const draftOf = (song: Song): Draft => ({
  id: song.id, title: song.title, author: song.author, origin: song.origin, bpm: song.bpm, beatsPerBar: song.beatsPerBar,
  ...(song.pulse ? { pulse: song.pulse } : {}), items: itemsOf(song.notes),
})

export function notesOf(items: Item[]): { notes: SongNote[]; end: number } {
  let at = 0
  const notes = items.flatMap(({ midi, beats, tab }) => {
    const start = at
    at += beats
    return midi === null ? [] : [{ midi, start, beats, ...(tab ? { tab } : {}) }]
  })
  return { notes, end: at }
}

/** Fecha o último compasso e cria os acordes. */
export function songOf(draft: Draft): Song {
  const { notes, end } = notesOf(draft.items)
  const beats = Math.max(1, Math.ceil(end / draft.beatsPerBar - 0.01)) * draft.beatsPerBar
  const song: Song = {
    id: draft.id, title: draft.title.trim() || 'Sem título', author: draft.author.trim() || 'Autor não informado', origin: draft.origin,
    style: 'propria', bpm: draft.bpm, beatsPerBar: draft.beatsPerBar, ...(draft.pulse ? { pulse: draft.pulse } : {}),
    notes, chords: [], beats, own: true,
  }
  return { ...song, chords: harmonize(song) }
}
