import type { Known } from '../library/known.ts'
import { arrange } from '../music/arrange.ts'
import { findKey } from '../music/harmonize.ts'
import { noteName } from '../music/notes.ts'
import { usesFlats, type Instrument } from '../music/instrument.ts'
import type { Song } from '../music/song.ts'
import { openTunes, type Loaded, type Tunes } from './file.ts'
import { rankVoices, topLine } from './lead.ts'
import { nameFor, NOBODY, type Famous, type Named } from './names.ts'
import { GUESSED, guessRhythm } from './rhythm.ts'
import { ImportError, toSong, type Part, type Tune } from './tune.ts'
import { cleanPath, openZip, type Entry } from './zip.ts'

export const MUSIC = /\.(mid|midi|kar|rmi|xml|musicxml|mxl|abc|txt|tab)$/i
const ZIP = /\.zip$/i
/** Tudo junto na memória do celular tem limite. */
export const MOST_FILES = 5000
export const MOST_SONGS = 3000
const MOST_UNPACKED = 500_000_000

export interface Source {
  file: File
  /** Caminho dentro da pasta escolhida, ou só o nome. */
  path: string
}

/** Onde a música está, para reabrir e trocar de faixa sem guardar tudo na memória. */
export interface Place {
  source: number
  entry?: string
  index: number
}

export interface Fit {
  notes: number
  /** Notas que o instrumento não alcança. */
  missing: number
  /** Tom em que vai soar. */
  key: string
}

export interface Found {
  song: Song
  path: string
  place: Place
  /** Nome da faixa escolhida, quando havia mais de uma. */
  voice: string
  voices: number
  /** O app não tem certeza da faixa. */
  unsure: boolean
  /** Tablatura não diz a duração das notas. */
  guessed: boolean
  known: Known | null
  /** Começo da melodia, sem o tom: igual em duas cópias da mesma música. */
  print: string
  fit: Fit
}

export interface Failed {
  path: string
  why: string
}

export type Progress =
  | { kind: 'count'; done: number; total: number; path: string }
  | { kind: 'found'; found: Found }
  | { kind: 'failed'; failed: Failed }
  | { kind: 'skipped'; files: number }
  | { kind: 'full' }

export const printOf = ({ notes }: Pick<Song, 'notes'>) =>
  (notes.length < 12 ? '' : notes.slice(1, 41).map((n, i) => n.midi - notes[i]!.midi).join(','))

export function fitIn(song: Song, inst: Instrument): Fit {
  const { notes, missing } = arrange(song, inst)
  const { root, minor } = findKey({ notes })
  const { name } = noteName(60 + root, usesFlats(inst))
  return { notes: song.notes.length, missing, key: `${name} ${minor ? 'menor' : 'maior'}` }
}

/** Nome da faixa para mostrar: sem o que o programa inventou. */
export const voiceName = (part: Part, at: number) => (/^(faixa|parte|track|staff|musicxml part)?[\s\d#-]*$/i.test(part.name.trim()) ? `Faixa ${at + 1}` : part.name.trim().slice(0, 60))

export function songFrom(tune: Tune, part: Part, id: string, { title, artist }: Pick<Named, 'title' | 'artist'>, origin = 'Arquivo importado'): Song {
  return toSong({ ...tune, title, author: artist }, { ...part, notes: topLine(part.notes) }, { id, origin })
}

function build(loaded: Loaded, format: Tunes['format'], path: string, place: Place, inst: Instrument, famous: Famous): Found {
  const id = `minha-${crypto.randomUUID()}`
  let song: Song
  let named: Named
  let [voice, voices, unsure] = ['', 1, false]
  if (loaded.kind === 'text') {
    const { midis, gaps, tabs, heading = '' } = loaded.pasted
    named = nameFor({ title: heading, author: '' }, path, famous, false)
    const notes = guessRhythm(midis, gaps).map((n, i) => ({ ...n, ...(tabs?.[i] ? { tab: tabs[i] } : {}) }))
    const tune: Tune = { title: '', author: '', bpm: GUESSED, beatsPerBar: 4, parts: [], chords: [] }
    song = toSong({ ...tune, title: named.title, author: named.artist }, { name: '', notes }, { id, origin: 'Tablatura importada, com ritmo provisório' })
  } else {
    const { tune } = loaded
    const ranked = rankVoices(tune.parts)
    if (!ranked[0]) throw new ImportError('Não encontrei uma melodia neste arquivo.')
    const { part, chance } = ranked[0]
    named = nameFor(tune, path, famous, format !== 'midi')
    song = songFrom(tune, part, id, named)
    voices = ranked.length
    voice = voices > 1 ? voiceName(part, tune.parts.indexOf(part)) : ''
    unsure = chance < 0.7
  }
  return { song, path, place, voice, voices, unsure, guessed: loaded.kind === 'text', known: named.known ?? null, print: printOf(song), fit: fitIn(song, inst) }
}

interface Unit {
  path: string
  source: number
  entry?: string
  open: () => Promise<Blob>
}

const saying = (e: unknown) => (e instanceof ImportError ? e.message : 'Este arquivo está incompleto ou danificado.')
const hidden = (path: string) => /(^|\/)(\.|__MACOSX\/)/.test(path)

export interface Options {
  inst: Instrument
  famous?: Famous
  /** Caminhos já lidos: ao recomeçar depois de um arquivo que travou, não repete. */
  skip?: Set<string>
}

/** Lê tudo, um arquivo por vez, contando o que achou. Um arquivo com problema nunca para os outros. */
export async function* readBatch(sources: Source[], { inst, famous = NOBODY, skip = new Set() }: Options): AsyncGenerator<Progress> {
  const units: Unit[] = []
  let ignored = 0
  let unpacked = 0
  let full = false
  for (const [source, { file, path: raw }] of sources.entries()) {
    const path = cleanPath(raw || file.name)
    if (hidden(path)) continue
    if (!ZIP.test(path)) {
      // Sem extensão, o começo do arquivo diz se é MIDI.
      if (MUSIC.test(path) || (!/\.[a-z\d]{1,8}$/i.test(path) && (await file.slice(0, 4).text().catch(() => '')) === 'MThd')) units.push({ path, source, open: async () => file })
      else ignored++
      continue
    }
    if (skip.has(path)) continue
    try {
      const entries: Entry[] = await openZip(file)
      for (const e of entries) {
        if (hidden(e.name)) continue
        if (MUSIC.test(e.name)) {
          units.push({
            path: `${path}/${e.name}`, source, entry: e.name, open: async () => {
              const bytes = await e.read()
              unpacked += bytes.length
              if (unpacked > MOST_UNPACKED) throw new ImportError('Este zip é grande demais. Divida em partes.')
              return new Blob([bytes])
            },
          })
        } else if (ZIP.test(e.name)) yield { kind: 'failed', failed: { path: `${path}/${e.name}`, why: 'Zip dentro de zip. Extraia este e traga separado.' } }
        else ignored++
      }
    } catch (e) {
      yield { kind: 'failed', failed: { path, why: saying(e) } }
    }
  }
  if (units.length > MOST_FILES) {
    units.length = MOST_FILES
    full = true
  }
  if (ignored) yield { kind: 'skipped', files: ignored }

  let songs = 0
  let done = 0
  let total = units.length
  for (const { path, source, entry, open } of units) {
    if (skip.has(path)) {
      done++
      continue
    }
    if (songs >= MOST_SONGS) {
      full = true
      break
    }
    yield { kind: 'count', done, total, path }
    try {
      const { format, count, read } = await openTunes(await open())
      const room = Math.min(count, MOST_SONGS - songs)
      if (room < count) full = true
      total += room - 1
      let broken = 0
      let why = ''
      for (let index = 0; index < room; index++) {
        if (index && index % 10 === 0) yield { kind: 'count', done, total, path }
        try {
          yield { kind: 'found', found: build(read(index), format, path, { source, ...(entry ? { entry } : {}), index }, inst, famous) }
          songs++
        } catch (e) {
          broken++
          why ||= saying(e)
        }
        done++
      }
      if (broken) yield { kind: 'failed', failed: { path, why: count > 1 ? `${broken} de ${count} músicas deste livro não têm uma melodia que eu consiga ler.` : why } }
    } catch (e) {
      done++
      yield { kind: 'failed', failed: { path, why: saying(e) } }
    }
  }
  if (full) yield { kind: 'full' }
  yield { kind: 'count', done: total, total, path: '' }
}

export interface Choice {
  name: string
  chance: number
  song: Song
  fit: Fit
}

/** Reabre o arquivo de uma música e devolve todas as faixas, para ouvir e trocar. */
export async function choicesOf(sources: Source[], { place, song }: Pick<Found, 'place' | 'song'>, inst: Instrument): Promise<Choice[]> {
  const { file } = sources[place.source]!
  const data = place.entry ? new Blob([await (await openZip(file)).find((e) => e.name === place.entry)!.read()]) : file
  const loaded = (await openTunes(data)).read(place.index)
  return loaded.kind === 'tune' ? tuneChoices(loaded.tune, song.id, { title: song.title, artist: song.author }, inst, song.origin) : []
}

export function tuneChoices(tune: Tune, id: string, named: Pick<Named, 'title' | 'artist'>, inst: Instrument, origin?: string): Choice[] {
  return rankVoices(tune.parts).slice(0, 24).flatMap(({ part, chance }) => {
    try {
      const song = songFrom(tune, part, id, named, origin)
      return [{ name: voiceName(part, tune.parts.indexOf(part)), chance, song, fit: fitIn(song, inst) }]
    } catch {
      return []
    }
  })
}
