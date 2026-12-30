import { Back } from './components/Back.tsx'
import { Blank } from './components/Blank.tsx'
import { Guard } from './components/Crash.tsx'
import { loadPages } from './library/pages.ts'
import { Activity, memo, startTransition, useEffect, useLayoutEffect, useState, type ReactNode, type Dispatch, type SetStateAction } from 'react'
import type { Block, Plan } from './coach/plan.ts'
import { useRoom } from './components/room.ts'
import { Shell } from './components/Shell.tsx'
import { lessonById, themeById } from './content/lessons.ts'
import { findSong } from './content/songs.ts'
import { loadPacked } from './library/acervo.ts'
import { artOf } from './library/artwork.ts'
import { isPacked } from './library/pack.ts'
import type { Song } from './music/song.ts'
import { MicProvider } from './practice/mic.tsx'
import { ClimbPractice } from './practice/Climb.tsx'
import { Recital } from './recital/Recital.tsx'
import { WatchStage } from './practice/WatchStage.tsx'
import { finishTurnOff, pushState, sync } from './push.ts'
import { PlayerProvider } from './player.tsx'
import { swap, go, TABS, useRoute } from './router.ts'
import { AskCoach, type Talks } from './screens/AskCoach.tsx'
import { SocialProvider } from './social/social.tsx'
import { AddSong } from './screens/AddSong.tsx'
import { askCollection } from './screens/collection.ts'
import { ChatScreen } from './screens/Chat.tsx'
import { Friends } from './screens/Friends.tsx'
import { Improvise } from './screens/Improvise.tsx'
import { NoteAtlas } from './screens/NoteAtlas.tsx'
import { SightReading } from './screens/SightReading.tsx'
import { SoundLab } from './screens/SoundLab.tsx'
import { JOURNEYS } from './content/journeys.ts'
import { JourneyPage } from './screens/JourneyPage.tsx'
import { KnownSong } from './screens/KnownSong.tsx'
import { LessonPage } from './screens/LessonPage.tsx'
import { Credits } from './screens/Credits.tsx'
import { Contact, Letters } from './screens/Contact.tsx'
import { Privacy, Terms } from './screens/Legal.tsx'
import { Metronome } from './screens/Metronome.tsx'
import { MicTest } from './screens/MicTest.tsx'
import { Path } from './screens/Path.tsx'
import { Progress } from './screens/Progress.tsx'
import { Session } from './screens/Session.tsx'
import { SettingsScreen } from './screens/Settings.tsx'
import { SongPage, SongPractice } from './screens/SongPage.tsx'
import { Songs } from './screens/Songs.tsx'
import { ThemePage } from './screens/ThemePage.tsx'
import { Today } from './screens/Today.tsx'
import { Tuner } from './screens/Tuner.tsx'
import { Welcome } from './screens/Welcome.tsx'
import { WorkoutEditor } from './screens/Workout.tsx'
import { AccountProvider } from './store/account.tsx'
import { StoreProvider, useStore } from './store/store.tsx'

const isMode = (m?: string): m is 'learn' | 'slow' | 'play' => m === 'learn' || m === 'slow' || m === 'play'

/** O servidor de lembretes precisa saber se hoje já teve treino. */
function useReminderSync() {
  const { settings, attempts, practice } = useStore()
  const state = settings.reminder.on ? JSON.stringify(pushState(settings, attempts, practice)) : null
  useEffect(() => {
    if (!state) return void finishTurnOff()
    const id = setTimeout(() => sync(JSON.parse(state)), 1500)
    return () => clearTimeout(id)
  }, [state])
}

/** Deixa o acervo pronto enquanto a pessoa olha a primeira tela: a aba Músicas abre já cheia. */
function useWarmUp() {
  useEffect(() => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200))
    const cancel = window.cancelIdleCallback ?? clearTimeout
    const id = idle(() => {
      askCollection()
      loadPages().catch(() => {})
    })
    return () => cancel(id)
  }, [])
}

/** Tocar no aviso de mensagem com o app aberto leva à conversa, menos no meio de um exercício. */
function useNoticeLink() {
  useEffect(() => {
    const hear = (e: MessageEvent<{ open?: unknown }>) => {
      const path = e.data?.open
      if (typeof path === 'string' && /^conversa\/[0-9a-f-]{36}$/.test(path) && !document.querySelector('.play')) go(path)
    }
    navigator.serviceWorker?.addEventListener('message', hear)
    return () => navigator.serviceWorker?.removeEventListener('message', hear)
  }, [])
}

/** Página, guia e treino da mesma música: uma sala só, na cor da capa. */
function InRoom({ song, children }: { song: Song; children: ReactNode }) {
  useRoom(artOf(song).ground)
  return children
}

/** Uma música apagada, ou trazida em outro aparelho: o endereço ficou, as notas não. */
const NoSong = () => (
  <main className="page"><Back /><Blank title="Esta música não está aqui">
    <p>Ela foi apagada ou ainda não chegou a este aparelho.</p>
    <button className="primary" onClick={() => swap('musicas')}>Ver as músicas</button>
  </Blank></main>
)

/** Uma música, do app ou do acervo. A melodia do acervo chega em um arquivo pequeno e fica guardada. */
function OneSong({ id }: { id: string }) {
  const [, , mode, options = ''] = useRoute()
  const [state, setState] = useState<'busy' | 'failed' | 'ready'>('busy')
  const song = findSong(id)
  const missing = !song
  useEffect(() => {
    if (state !== 'busy' || !missing) return
    let on = true
    loadPacked([id]).then(() => on && setState(findSong(id) ? 'ready' : 'failed'), () => on && setState('failed'))
    return () => { on = false }
  }, [id, state, missing])
  if (song) {
    return (
      <InRoom song={song}>
        {mode === 'ver' ? <WatchStage key={song.id} song={song} />
          : mode === 'recital' ? <Recital key={song.id} song={song} />
          : mode === 'subir' ? <ClimbPractice key={`${id}/${options}`} song={song} options={options} />
          : isMode(mode) ? <SongPractice key={`${id}/${mode}/${options}`} song={song} mode={mode} options={options} />
            : <SongPage key={song.id} song={song} />}
      </InRoom>
    )
  }
  return (
    <main className="page fetching" aria-busy={state === 'busy'}>
      <Back />
      {state === 'busy' ? <p role="status">Abrindo a música</p> : (
        <>
          <h1>Não consegui abrir esta música</h1>
          <p role="alert">Ela ainda não está guardada neste aparelho. Confira a internet e tente de novo.</p>
          <button className="primary" onClick={() => setState('busy')}>Tentar de novo</button>
        </>
      )}
    </main>
  )
}

interface Draft { id?: string; name: string; blocks: Block[] }
interface Work {
  plan: { plan: Plan; key: number } | null
  workout: Draft | null
  start: (p: Plan | null) => void
  talks: Talks
  setTalks: Dispatch<SetStateAction<Talks>>
}

/** Telas cheias, sem o menu. Devolve null quando o endereço é de uma aba. */
function useFull({ plan, workout, start, talks, setTalks }: Work) {
  const [page = '', id, mode, options = '', extra] = useRoute()
  const { settings } = useStore()

  if (page === 'privacidade') return <Privacy />
  if (page === 'creditos') return <Credits />
  if (page === 'contato') return <Contact about={id} />
  if (page === 'recados') return <Letters />
  if (page === 'termos') return <Terms />
  // Quem volta do login ou chega por convite precisa ver a conta antes da primeira lição.
  if (!settings.welcomed && page !== 'microfone' && page !== 'ajustes' && page !== 'amigos' && page !== 'conversa') return <Welcome />

  if (page === 'licao') {
    const lesson = lessonById(id ?? '')
    if (lesson) return <LessonPage key={lesson.id} lesson={lesson} />
  }
  if (page === 'tema') {
    const theme = themeById(id ?? '')
    if (theme) return <ThemePage key={theme.id} theme={theme} />
  }
  if (page === 'musica' && id) return findSong(id) || isPacked(id) ? <OneSong key={id} id={id} /> : <NoSong />
  if (page === 'treino') return <Session key={plan?.key ?? 'aberto'} plan={plan?.plan ?? null} />
  if (page === 'adicionar') return id === 'editor'
    ? <AddSong key={mode} edit={mode} />
    : <AddSong key={`${id}/${mode}/${options}`} how={id} title={mode?.slice(0, 120)} author={options === '-' ? '' : options.slice(0, 120)} />
  if (page === 'conhecida' && id) {
    return <KnownSong key={`${id}/${mode}`} title={id} artist={!mode || mode === '-' ? '' : mode} year={Number(options) || undefined} free={extra === 'livre'} />
  }
  if (page === 'roteiro') {
    const journey = JOURNEYS.find((j) => j.id === id)
    if (journey) return <JourneyPage key={journey.id} journey={journey} />
  }
  if (page === 'microfone') return <MicTest step={id} />
  if (page === 'afinador') return <Tuner />
  if (page === 'metronomo') return <Metronome />
  if (page === 'improvisar') return <Improvise />
  if (page === 'laboratorio') return <SoundLab tab={id} />
  if (page === 'notas') return <NoteAtlas tab={id} />
  if (page === 'leitura') return <SightReading />

  if (page === 'conversa' && id) return <ChatScreen key={id} pid={id} />
  if (page === 'coach') return <AskCoach talks={talks} setTalks={setTalks} />
  if (page === 'montar') return <WorkoutEditor from={workout} onStart={start} />
  return null
}

// Voltar a uma aba não muda nada nela: sem isto, o React refaz a tela inteira na hora do toque.
const [SongsTab, PathTab, ProgressTab, SettingsTab] = [memo(Songs), memo(Path), memo(Progress), memo(SettingsScreen)]

/** As abas ficam montadas depois da primeira visita: trocar é instantâneo e nada recomeça do zero. */
function Screens() {
  const route = useRoute()
  const { today, instrument: { id: inst } } = useStore()
  const [plan, setPlan] = useState<Work['plan']>(null)
  const [workout, setWorkout] = useState<Draft | null>(null)
  const [talks, setTalks] = useState<Talks>({})
  useReminderSync()
  useWarmUp()
  useNoticeLink()
  const start = (p: Plan | null) => {
    setPlan(p && { plan: p, key: Date.now() })
    // Quem veio da montagem já terminou com ela: voltar leva para Hoje.
    if (location.hash.startsWith('#/montar')) swap('treino')
    else go('treino')
  }
  const edit = (from: Draft) => {
    setWorkout(from)
    go('montar')
  }
  const full = useFull({ plan, workout, start, talks, setTalks })
  // Só as abas reservam o espaço da barra de rolagem; a tela cheia vai de borda a borda.
  const filled = full !== null
  useLayoutEffect(() => { document.documentElement.toggleAttribute('data-full', filled) }, [filled])
  // Enquanto uma tela cheia está aberta, a aba de onde a pessoa veio espera como estava.
  const [tab, setTab] = useState(route)
  if (!full && tab !== route) setTab(route)
  const at = TABS.includes(tab[0] ?? '') ? tab[0] ?? '' : ''
  const [seen, setSeen] = useState<string[]>([])
  if (!full && !seen.includes(at)) setSeen([...seen, at])
  // A estante é a aba mais pesada: monta escondida, em prioridade baixa, para a primeira visita também ser instantânea.
  useEffect(() => {
    if (filled) return
    const id = setTimeout(() => startTransition(() => setSeen((s) => (s.includes('musicas') ? s : [...s, 'musicas']))), 2500)
    return () => clearTimeout(id)
  }, [filled])

  const tabs: Record<string, ReactNode> = {
    '': <Today key={`${inst}${today}${plan?.key}`} onStart={start} onEdit={edit} />,
    trilha: <PathTab key={inst} />,
    musicas: <SongsTab view={at === 'musicas' ? tab[1] : undefined} of={at === 'musicas' ? tab[2] : undefined} />,
    progresso: <ProgressTab />,
    amigos: <Friends code={at === 'amigos' ? tab[1] : undefined} />,
    ajustes: <SettingsTab />,
  }
  return (
    <>
      <Activity mode={full ? 'hidden' : 'visible'}>
        <Shell at={at}>
          {seen.map((t) => <Activity key={t} mode={t === at ? 'visible' : 'hidden'}><main className="page"><Guard at={t}>{tabs[t]}</Guard></main></Activity>)}
        </Shell>
      </Activity>
      {full && <Guard at={route.join('/')} full>{full}</Guard>}
    </>
  )
}

export function App() {
  return <StoreProvider><AccountProvider><SocialProvider><MicProvider><PlayerProvider><Screens /></PlayerProvider></MicProvider></SocialProvider></AccountProvider></StoreProvider>
}
