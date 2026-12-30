import Dexie, { type EntityTable } from 'dexie'
import type { Kind } from '../../shared/sync.ts'
import type { Mix } from '../audio/guide.ts'
import { LEVELS, type Levels } from '../audio/volume.ts'
import type { Block } from '../coach/plan.ts'
import type { Attempt, Pause, Practice } from '../coach/progress.ts'
import type { Choice } from '../jam/choice.ts'
import type { Marks } from '../lab/marks.ts'
import { HARP_KEYS, type HarpKey } from '../music/harmonica.ts'
import type { InstrumentId, MelodicaKeys } from '../music/instrument.ts'
import type { FluteSystem } from '../music/recorder.ts'
import type { Song } from '../music/song.ts'
import type { Reading } from '../reading/level.ts'
import { isFavorite, isVideo, JOINED, object, RESTORED, same } from './merge.ts'

export interface Recording {
  id: string
  at: number
  song: string
  score: number
  audio: Blob
  /** Segundo em que a música começa, depois da contagem. As gravações antigas não têm. */
  lead?: number
  /** Tocada em um recital. */
  recital?: true
}

/** Música da pessoa. Sem `song`, foi apagada: a marca avisa os outros aparelhos. */
export interface OwnSong {
  id: string
  song: Song | null
  updated: number
}

export interface Workout {
  id: string
  name: string
  instrument: InstrumentId
  blocks: Block[]
  updated: number
  deleted?: boolean
}

export interface Wish {
  title: string
  artist: string
  year?: number
  free?: boolean
}

/** Uma música favorita. Com `id`, está pronta no app; sem ele, é só conhecida de nome. */
export interface Favorite {
  id?: string
  title: string
  artist: string
  year?: number
  free?: boolean
  at: number
}

/** Vídeo que a pessoa escolheu para uma música em um instrumento. */
export interface MyVideo {
  id: string
  title: string
  channel: string
  channelUrl: string
}

export interface Settings {
  welcomed: boolean
  instrument: InstrumentId
  harp: HarpKey
  flute: FluteSystem
  keys: MelodicaKeys
  headphones: boolean
  /** Sininhos do app: favorita, estrela, recorde. */
  cues: boolean
  /** Como a pessoa assina o cartaz do recital. Fica só no aparelho. */
  stageName: string
  /** Volume da melodia e da banda em "Ver tocando" e no tocador. */
  mix: Mix
  /** Volume de tudo e do metrônomo, neste aparelho. */
  sound: Levels
  /** Atraso extra do som neste aparelho, em segundos. */
  lag: number
  minutes: number
  /** Treinos por semana. */
  goal: number
  goalSong: string | null
  /** Trilha por tema que o treino do dia segue, por instrumento. Vazio: a principal. */
  themes: Partial<Record<InstrumentId, string>>
  goalSince: string | null
  /** Depois desta hora, o treino silencioso vem primeiro. */
  quietAfter: number
  pauses: Pause[]
  reminder: { on: boolean; time: string; days: number[] }
  /** 3D pesou neste aparelho: usar o desenho. */
  flatHarp: boolean
  /** Mostrar partitura junto da tablatura. */
  staff: boolean
  /** Músicas que a pessoa quer aprender e ainda não trouxe para o app. */
  wishes: Wish[]
  /** Músicas marcadas com o coração. null até a primeira: aí valem as que estavam em `wishes`. */
  favorites: Favorite[] | null
  /** Vídeos que a pessoa colou, por instrumento e música. A chave vem de `myVideoKey`. */
  videos: Record<string, MyVideo>
  /** Coach com IA: desligado até a pessoa ativar. */
  /** Comentário da IA sobre a semana que começou neste dia. */
  /** Marcas do laboratório, nível de leitura e escolhas de Improvisar. Quem confere o formato é cada tela. */
  lab: Partial<Marks> | null
  reading: Partial<Reading> | null
  jam: Partial<Choice> | null
}

export const DEFAULTS: Settings = {
  welcomed: false, instrument: 'gaita', harp: 'C', flute: 'german', keys: 32, headphones: false, cues: true, stageName: '', mix: { melody: 1, band: 0.85 }, sound: LEVELS, lag: 0, minutes: 15, goal: 5,
  goalSong: null, themes: {}, goalSince: null, quietAfter: 22, pauses: [], reminder: { on: false, time: '19:00', days: [1, 2, 3, 4, 5] },
  flatHarp: false, staff: false, wishes: [], favorites: null, videos: {},
  lab: null, reading: null, jam: null,
}

/** Dependem do aparelho, então não acompanham a conta. */
export const LOCAL_SETTINGS: (keyof Settings)[] = ['cues', 'flatHarp', 'headphones', 'lag', 'mix', 'reminder', 'sound', 'stageName', 'welcomed']

const DAY = /^\d{4}-\d{2}-\d{2}$/
const oneOf = (...list: unknown[]) => (v: unknown) => list.includes(v)
const between = (low: number, high: number) => (v: unknown) => typeof v === 'number' && v >= low && v <= high
const every = (ok: (v: unknown) => boolean) => (v: unknown) => Object.values(v as object).every(ok)
const orNull = (ok: (v: unknown) => boolean) => (v: unknown) => v === null || ok(v)
const text = (v: unknown) => typeof v === 'string'
const named = (v: unknown) => object(v) && text(v.title) && text(v.artist)
/** Um valor estranho aqui derrubaria a tela em toda abertura, e ainda iria para os outros aparelhos. */
const CONTENT: Partial<Record<keyof Settings, (v: unknown) => boolean>> = {
  instrument: oneOf('gaita', 'flauta', 'escaleta'), harp: oneOf(...HARP_KEYS), flute: oneOf('german', 'baroque'), keys: oneOf(32, 37),
  minutes: between(1, 180), goal: between(1, 7), quietAfter: between(0, 24), goalSong: orNull(text), goalSince: orNull(text), themes: every(text),
  pauses: every((p) => object(p) && DAY.test(String(p.from)) && DAY.test(String(p.to))),
  wishes: every(named), favorites: orNull((v) => Array.isArray(v) && v.every(isFavorite)), videos: every(isVideo),
  sound: every(between(0, 1)),
  lab: orNull(object), reading: orNull(object), jam: orNull(object),
}

/** O valor tem o formato que esta versão do app espera. */
export function fits(key: string, value: unknown): key is keyof Settings {
  if (!Object.hasOwn(DEFAULTS, key)) return false
  const usual = DEFAULTS[key as keyof Settings]
  const shaped = usual === null || (typeof usual === typeof value && value !== null && Array.isArray(usual) === Array.isArray(value))
  return shaped && (CONTENT[key as keyof Settings]?.(value) ?? true)
}

/** Uma anotação por dia: como foi e o que vale lembrar no próximo treino. */
export interface Note {
  /** O dia, como "2026-12-28". */
  id: string
  feel: Feel | null
  text: string
  updated: number
}
export type Feel = 'pesado' | 'no-ponto' | 'leve'
export const FEELS: Record<Feel, string> = { pesado: 'Pesado', 'no-ponto': 'No ponto', leve: 'Leve' }
export const NOTE_LIMIT = 280
export const isNote = (n: unknown): n is Note => {
  const note = n as Note
  return /^\d{4}-\d{2}-\d{2}$/.test(note?.id) && typeof note.text === 'string' && note.text.length <= NOTE_LIMIT && (note.feel === null || Object.hasOwn(FEELS, note.feel))
}

export interface SettingRow {
  key: string
  value: unknown
  updated?: number
}


export const db = new Dexie('folego') as Dexie & {
  attempts: EntityTable<Attempt, 'id'>
  practice: EntityTable<Practice, 'id'>
  recordings: EntityTable<Recording, 'id'>
  settings: EntityTable<SettingRow, 'key'>
  songs: EntityTable<OwnSong, 'id'>
  workouts: EntityTable<Workout, 'id'>
  notes: EntityTable<Note, 'id'>
  /** O que mudou aqui e ainda não foi para a conta. */
  pending: EntityTable<{ key: string; kind: Kind; id: string }, 'key'>
}

// Cada treino é um registro novo com id próprio: dois aparelhos nunca apagam o do outro.
db.version(1).stores({
  attempts: 'id, day, at',
  practice: 'id, day',
  recordings: 'id, song, at',
  settings: 'key',
})
db.version(2).stores({ songs: 'id', workouts: 'id', pending: 'key' })
db.version(3).stores({ notes: 'id' })

export const TABLE_OF = { attempt: 'attempts', practice: 'practice', song: 'songs', workout: 'workouts', setting: 'settings', note: 'notes' } as const

/** Grava e anota que a conta ainda não tem esta versão. */
export async function put(kind: Kind, rows: object[]): Promise<void> {
  const table = db.table(TABLE_OF[kind])
  const idOf = (row: object) => (kind === 'setting' ? (row as SettingRow).key : (row as { id: string }).id)
  const shared = rows.filter((r) => kind !== 'setting' || !LOCAL_SETTINGS.includes(idOf(r) as keyof Settings))
  await db.transaction('rw', table, db.pending, async () => {
    await table.bulkPut(rows)
    await db.pending.bulkPut(shared.map((r) => ({ key: `${kind}:${idOf(r)}`, kind, id: idOf(r) })))
  })
}

/** Guarda preferências. As que se juntam partem do que está no banco: outra aba pode ter gravado um recorde. */
export const putSettings = (change: Partial<Settings>): Promise<void> =>
  db.transaction('rw', db.settings, db.pending, async () => {
    const rows: SettingRow[] = []
    for (const [key, value] of Object.entries(change)) {
      const join = value ? JOINED[key] : undefined
      rows.push({ key, value: join ? join((await db.settings.get(key))?.value, value) : value, updated: Date.now() })
    }
    await put('setting', rows)
  })

/** Antes, estas três ficavam soltas no navegador. Entram no banco uma vez, e daí na cópia e na conta. */
const LOOSE = { lab: 'folego:laboratorio', reading: 'folego:leitura', jam: 'folego:improvisar' } as const
export async function bringLoose(): Promise<void> {
  for (const [key, name] of Object.entries(LOOSE)) {
    let old: unknown = null
    try { old = JSON.parse(localStorage.getItem(name) ?? 'null') } catch { /* Estragada: não há o que trazer. */ }
    if (old) {
      const mine = await db.settings.get(key)
      await put('setting', [{ key, value: JOINED[key]!(old, mine?.value), updated: Date.now() }])
    }
    try { localStorage.removeItem(name) } catch { /* Navegador sem espaço próprio. */ }
  }
}

export async function loadAll() {
  const [attempts, practice, saved, songs, workouts, notes] = await Promise.all([
    db.attempts.toArray(), db.practice.toArray(), db.settings.toArray(), db.songs.toArray(), db.workouts.toArray(), db.notes.toArray(),
  ])
  const settings = { ...DEFAULTS, ...Object.fromEntries(saved.map((s) => [s.key, s.value])) } as Settings
  return {
    attempts, practice, settings, notes,
    songs: songs.toSorted((a, b) => b.updated - a.updated).flatMap((s) => s.song ?? []),
    workouts: workouts.filter((w) => !w.deleted).toSorted((a, b) => b.updated - a.updated),
  }
}

export async function exportData(): Promise<Blob> {
  const data = await loadAll()
  return new Blob([JSON.stringify({ app: 'folego', version: 2, ...data }, null, 1)], { type: 'application/json' })
}

export const isSong = (s: unknown): s is Song => {
  const song = s as Song
  return typeof song?.id === 'string' && typeof song.title === 'string' && song.beats > 0 && song.beatsPerBar > 0 && Array.isArray(song.chords) &&
    Array.isArray(song.notes) && song.notes.every((n) => Number.isFinite(n?.midi) && Number.isFinite(n.start) && n.beats > 0)
}

/** Soma os registros do arquivo aos que já existem; nada é apagado. */
export async function importData(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as Partial<Record<string, unknown>>
  const valid = (list: unknown, amount: 'score' | 'seconds'): list is { id: string; day: string }[] =>
    Array.isArray(list) && list.every((r) => typeof r?.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r?.day) && Number.isFinite(r[amount]) && Number.isFinite(r.at))
  if (data.app !== 'folego' || !valid(data.attempts, 'score') || !valid(data.practice, 'seconds')) throw new Error('arquivo inválido')
  const songs = Array.isArray(data.songs) ? data.songs.filter(isSong) : []
  const workouts = Array.isArray(data.workouts) ? (data.workouts as Workout[]).filter((w) => typeof w?.id === 'string' && Array.isArray(w.blocks)) : []
  // Uma anotação feita aqui depois do arquivo vale mais que a dele.
  const mine = new Map((await db.notes.toArray()).map((n) => [n.id, n.updated]))
  const notes = Array.isArray(data.notes) ? data.notes.filter(isNote).filter((n) => n.updated > (mine.get(n.id) ?? 0)) : []
  await put('note', notes)
  await put('attempt', data.attempts)
  await put('practice', data.practice)
  await put('song', songs.map((song) => ({ id: song.id, song: { ...song, own: true }, updated: Date.now() })))
  await put('workout', workouts)
  await restoreSettings(data.settings)
  return data.attempts.length + data.practice.length + songs.length + workouts.length
}

/** O que já foi escolhido aqui fica. O arquivo completa o resto: favoritas, vídeos, recordes e o que ainda estava no padrão. */
async function restoreSettings(saved: unknown) {
  if (typeof saved !== 'object' || saved === null) return
  const mine = new Map((await db.settings.toArray()).map((s) => [s.key, s.value]))
  const rows: SettingRow[] = []
  for (const [key, value] of Object.entries(saved)) {
    if (!fits(key, value) || LOCAL_SETTINGS.includes(key)) continue
    const join = RESTORED[key]
    if (!join && mine.has(key)) continue
    const next = join ? join(value, mine.get(key)) : value
    // O que só existe no arquivo entra como o mais antigo: se a conta tiver outro valor, vale o dela.
    if (!same(next, mine.get(key) ?? DEFAULTS[key])) rows.push({ key, value: next, updated: mine.has(key) ? Date.now() : 1 })
  }
  await put('setting', rows)
}

/** Limpa este aparelho por completo. */
export const wipe = () => db.delete()
