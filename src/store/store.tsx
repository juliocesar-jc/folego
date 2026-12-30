import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { setTimbre, warmUp } from '../audio/bank.ts'
import { setCues } from '../audio/cues.ts'
import { setLevels, type Levels } from '../audio/volume.ts'
import { dayKey } from '../coach/days.ts'
import type { Attempt, Practice } from '../coach/progress.ts'
import type { Context as CoachContext } from '../coach/plan.ts'
import { paintBar } from '../components/room.ts'
import { setOwnSongs } from '../content/songs.ts'
import { loadPacked } from '../library/acervo.ts'
import { isPacked } from '../library/pack.ts'
import { buildInstrument, type Instrument, type InstrumentId } from '../music/instrument.ts'
import type { Song } from '../music/song.ts'
import { bringLoose, DEFAULTS, loadAll, put, putSettings, type Note, type Settings, type Workout } from './db.ts'

interface Data {
  attempts: Attempt[]
  practice: Practice[]
  settings: Settings
  /** Músicas adicionadas pela pessoa. */
  songs: Song[]
  workouts: Workout[]
  /** Diário: no máximo uma anotação por dia. */
  notes: Note[]
}

interface Store extends Data {
  instrument: Instrument
  today: string
  coach: CoachContext
  addAttempt: (a: Omit<Attempt, 'id' | 'at' | 'day'>) => void
  addPractice: (seconds: number, silent: boolean) => void
  set: (change: Partial<Settings>) => void
  saveSong: (song: Song) => void
  removeSong: (id: string) => void
  saveWorkout: (w: Omit<Workout, 'updated'>) => void
  removeWorkout: (id: string) => void
  /** Em branco e sem dizer como foi, a anotação some das telas. */
  saveNote: (day: string, change: Partial<Pick<Note, 'feel' | 'text'>>) => void
  reload: () => Promise<void>
}

const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore fora do StoreProvider')
  return store
}

/** Músicas do acervo citadas no histórico, na meta e nos treinos: o coach fala delas pelo nome. */
async function bringSongs({ attempts, settings, workouts }: Data) {
  const ids = [settings.goalSong ?? '', ...attempts.map((a) => a.ref), ...workouts.flatMap((w) => w.blocks.map((b) => ('ref' in b ? b.ref : '')))]
  if (!ids.some(isPacked)) return
  // Sem internet e sem cópia no aparelho, o app abre assim mesmo.
  await Promise.race([loadPacked(ids).catch(() => undefined), new Promise((ok) => setTimeout(ok, 4000))])
}

/** A cor do instrumento vale para a página inteira, inclusive as janelas. */
function useField(inst: string | undefined) {
  // A cor de abertura do HTML sai de cena: daqui em diante a parede é a da sala do instrumento.
  useLayoutEffect(() => {
    if (!inst) return
    const root = document.documentElement
    root.dataset.inst = inst
    root.style.background = ''
    paintBar()
  }, [inst])
}

/** O som do instrumento chega com o app já aberto e parado, sem disputar com a primeira tela. */
function useSounds(inst: InstrumentId | undefined, cues: boolean | undefined, levels: Levels | undefined) {
  useEffect(() => setCues(cues ?? true), [cues])
  useEffect(() => { if (levels) setLevels(levels) }, [levels])
  useEffect(() => {
    if (!inst) return
    setTimbre(inst)
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const id = setTimeout(() => void warmUp(), 1800)
    return () => clearTimeout(id)
  }, [inst])
}

function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()))
    const id = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const [broken, setBroken] = useState(false)
  const today = useToday()
  useField(data?.settings.instrument)
  useSounds(data?.settings.instrument, data?.settings.cues, data?.settings.sound)

  /** Gravações em andamento: reler o banco no meio delas apagaria da tela o que acabou de entrar. */
  const writing = useRef<Promise<unknown>>(Promise.resolve())
  const reload = useCallback(async () => {
    for (;;) {
      const before = writing.current
      await before
      const next = await loadAll()
      if (writing.current !== before) continue
      await bringSongs(next)
      return setData(next)
    }
  }, [])
  useEffect(() => {
    // Sem espaço para trazer o que estava solto, o resto ainda abre. Na próxima vez ele tenta de novo.
    bringLoose().catch(() => {}).then(reload).catch(() => {
      // Navegação privada pode bloquear o banco: o app funciona, mas não guarda.
      setBroken(true)
      setData({ attempts: [], practice: [], settings: DEFAULTS, songs: [], workouts: [], notes: [] })
    })
  }, [reload])

  const stamp = () => ({ id: crypto.randomUUID(), at: Date.now(), day: dayKey(new Date()) })
  const save = useCallback((work: Promise<unknown>) => {
    writing.current = Promise.all([writing.current, work.catch(() => setBroken(true))])
  }, [])

  const addAttempt = useCallback<Store['addAttempt']>((a) => {
    const row = { ...a, ...stamp() }
    setData((d) => d && { ...d, attempts: [...d.attempts, row] })
    save(put('attempt', [row]))
  }, [save])

  const addPractice = useCallback<Store['addPractice']>((seconds, silent) => {
    if (seconds < 5) return
    const row = { seconds: Math.round(seconds), silent, ...stamp() }
    setData((d) => d && { ...d, practice: [...d.practice, row] })
    save(put('practice', [row]))
  }, [save])

  const set = useCallback<Store['set']>((change) => {
    setData((d) => d && { ...d, settings: { ...d.settings, ...change } })
    save(putSettings(change))
  }, [save])

  const saveSong = useCallback<Store['saveSong']>((song) => {
    setData((d) => d && { ...d, songs: [song, ...d.songs.filter((s) => s.id !== song.id)] })
    save(put('song', [{ id: song.id, song, updated: Date.now() }]))
  }, [save])
  const removeSong = useCallback<Store['removeSong']>((id) => {
    setData((d) => d && { ...d, songs: d.songs.filter((s) => s.id !== id) })
    save(put('song', [{ id, song: null, updated: Date.now() }]))
  }, [save])

  const saveWorkout = useCallback<Store['saveWorkout']>((w) => {
    const row = { ...w, updated: Date.now() }
    setData((d) => d && { ...d, workouts: [row, ...d.workouts.filter((o) => o.id !== w.id)] })
    save(put('workout', [row]))
  }, [save])
  const removeWorkout = useCallback<Store['removeWorkout']>((id) => {
    setData((d) => d && { ...d, workouts: d.workouts.filter((o) => o.id !== id) })
    save(put('workout', [{ id, name: '', instrument: 'gaita', blocks: [], updated: Date.now(), deleted: true }]))
  }, [save])

  const notes = data?.notes
  const saveNote = useCallback<Store['saveNote']>((day, change) => {
    const row = { feel: null, text: '', ...notes?.find((n) => n.id === day), ...change, id: day, updated: Date.now() }
    setData((d) => d && { ...d, notes: [...d.notes.filter((n) => n.id !== day), row] })
    save(put('note', [row]))
  }, [notes, save])

  const { instrument: kind, harp, flute, keys } = data?.settings ?? DEFAULTS
  const instrument = useMemo(() => buildInstrument(kind, { harp, flute, keys }), [kind, harp, flute, keys])
  const songs = data?.songs
  // Antes de desenhar as telas: elas procuram as músicas pelo id.
  useMemo(() => setOwnSongs(songs ?? []), [songs])

  const value = useMemo<Store | null>(() => data && {
    ...data, today, instrument, addAttempt, addPractice, set, reload, saveSong, removeSong, saveWorkout, removeWorkout, saveNote,
    coach: { attempts: data.attempts, practice: data.practice, today, goalSong: data.settings.goalSong, theme: data.settings.themes[instrument.id] ?? null, instrument },
  }, [data, today, instrument, addAttempt, addPractice, set, reload, saveSong, removeSong, saveWorkout, removeWorkout, saveNote])

  if (!value) return <main className="loading" aria-busy="true"><p className="logo">Fôlego</p></main>
  return (
    <StoreContext value={value}>
      {broken && <p className="problem banner" role="alert">Este navegador não está deixando guardar o progresso. Saia do modo privado para não perder os treinos.</p>}
      {children}
    </StoreContext>
  )
}

/** Conta o tempo de treino da tela enquanto ela está visível e grava ao sair. */
export function usePracticeClock(silent: boolean, active = true) {
  const { addPractice } = useStore()
  const seconds = useRef(0)
  useEffect(() => {
    if (!active) return
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      if (document.visibilityState === 'visible') seconds.current += Math.min(2, (now - last) / 1000)
      last = now
    }
    const flush = () => {
      tick()
      const total = seconds.current
      seconds.current = 0
      addPractice(total, silent)
    }
    const id = setInterval(tick, 1000)
    // No celular o app pode ser encerrado em segundo plano: grava ao esconder.
    const hide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', hide)
      flush()
    }
  }, [silent, active, addPractice])
}
