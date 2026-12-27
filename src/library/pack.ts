import type { Level, SongNote, Style } from '../music/song.ts'

/**
 * Formato do acervo: cada nota é uma letra (altura) e, quando muda, a duração em doze avos de tempo.
 * "Q12SU6V" tem quatro notas; "_" é pausa. Um reel inteiro cabe em uns 300 bytes.
 */
const GRID = 12
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const LOW = 48

export function packNotes(notes: Pick<SongNote, 'midi' | 'start' | 'beats'>[]): string {
  let out = ''
  let at = 0
  let last = 0
  const put = (mark: string, size: number) => {
    out += mark + (size === last ? '' : size)
    last = size
  }
  for (const n of notes) {
    const [start, size] = [Math.round(n.start * GRID), Math.max(1, Math.round(n.beats * GRID))]
    if (start > at) put('_', start - at)
    const letter = ALPHABET[n.midi - LOW]
    if (!letter) throw new Error(`Altura fora do formato: ${n.midi}`)
    put(letter, size)
    at = start + size
  }
  return out
}

export function unpackNotes(text: string): SongNote[] {
  const notes: SongNote[] = []
  let at = 0
  let size = GRID
  for (const [, mark, length] of text.matchAll(/([A-Za-z_])(\d*)/g)) {
    if (length) size = Number(length)
    if (mark !== '_') notes.push({ midi: ALPHABET.indexOf(mark!) + LOW, start: at / GRID, beats: size / GRID })
    at += size
  }
  return notes
}

/** Ordem fixa: a posição vira letra no índice. Acrescente só no fim. */
export const PACK_STYLES: Style[] = ['infantil', 'brasileira', 'folk', 'classica', 'celta', 'blues', 'natal', 'hinos', 'dancas']

/** Uma linha do índice: o bastante para listar, filtrar e desenhar a capa sem baixar a melodia. */
export interface Entry {
  id: string
  title: string
  author: string
  origin: string
  style: Style
  beatsPerBar: number
  bars: number
  /** Gaita, flauta e escaleta. */
  levels: [Level, Level, Level]
  /** Técnicas além do básico, na mesma ordem. */
  needs: [string[], string[], string[]]
  /** Outros nomes da mesma música, separados por ponto e vírgula: só para a busca. */
  also: string
}

/** Partes: 128 arquivos pequenos, para abrir uma música sem baixar todas. */
export const SHARDS = 128
export const shardOf = (id: string) => parseInt(id.slice(1, 5), 16) % SHARDS
export const isPacked = (id: string) => /^a[0-9a-f]{8}$/.test(id)
