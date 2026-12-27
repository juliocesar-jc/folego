import { useEffect, useState } from 'react'
import { dailyPlan, type Block, type Plan } from './coach/plan.ts'
import { Icon } from './components/Icon.tsx'
import { Shell } from './components/Shell.tsx'
import { lessonById } from './content/lessons.ts'
import { findSong } from './content/songs.ts'
import { loadPacked } from './library/acervo.ts'
import { isPacked } from './library/pack.ts'
import { MicProvider } from './practice/mic.tsx'
import { WatchStage } from './practice/WatchStage.tsx'
import { pushState, sync } from './push.ts'
import { back, go, useRoute } from './router.ts'
import { AiCoach } from './screens/AiCoach.tsx'
import { SocialProvider } from './social/social.tsx'
import { AddSong } from './screens/AddSong.tsx'
import { Friends } from './screens/Friends.tsx'
import { KnownSong } from './screens/KnownSong.tsx'
import { LessonPage } from './screens/LessonPage.tsx'
import { Privacy, Terms } from './screens/Legal.tsx'
import { MicTest } from './screens/MicTest.tsx'
import { Path } from './screens/Path.tsx'
import { Progress } from './screens/Progress.tsx'
import { Session } from './screens/Session.tsx'
import { SettingsScreen } from './screens/Settings.tsx'
import { SongPage, SongPractice } from './screens/SongPage.tsx'
import { Songs } from './screens/Songs.tsx'
import { Today } from './screens/Today.tsx'
import { Welcome } from './screens/Welcome.tsx'
import { WorkoutEditor } from './screens/Workout.tsx'
import { AccountProvider } from './store/account.tsx'
import { StoreProvider, useStore } from './store/store.tsx'

const isMode = (m?: string) => m === 'learn' || m === 'slow' || m === 'play'

/** O servidor de lembretes precisa saber se hoje já teve treino. */
function useReminderSync() {
  const { settings, attempts, practice } = useStore()
  const state = settings.reminder.on ? JSON.stringify(pushState(settings, attempts, practice)) : null
  useEffect(() => {
    if (!state) return
    const id = setTimeout(() => sync(JSON.parse(state)), 1500)
    return () => clearTimeout(id)
  }, [state])
}

/** Abre uma música do acervo: a melodia chega em um arquivo pequeno e fica guardada. */
function Fetching({ id }: { id: string }) {
  const [state, setState] = useState<'busy' | 'failed' | 'ready'>('busy')
  useEffect(() => {
    if (state !== 'busy') return
    let on = true
    loadPacked([id]).then(() => on && setState(findSong(id) ? 'ready' : 'failed'), () => on && setState('failed'))
    return () => { on = false }
  }, [id, state])
  if (state === 'ready') return <Screens />
  return (
    <main className="page fetching" aria-busy={state === 'busy'}>
      <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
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

function Screens() {
  const [page = '', id, mode, options = '', extra] = useRoute()
  const { settings, coach } = useStore()
  const [plan, setPlan] = useState<{ plan: Plan; key: number } | null>(null)
  const [workout, setWorkout] = useState<{ id?: string; name: string; blocks: Block[] } | null>(null)
  useReminderSync()

  if (page === 'privacidade') return <Privacy />
  if (page === 'termos') return <Terms />
  // Quem volta do login ou chega por convite precisa ver a conta antes da primeira lição.
  if (!settings.welcomed && page !== 'microfone' && page !== 'ajustes' && page !== 'amigos') return <Welcome />

  if (page === 'licao') {
    const lesson = lessonById(id ?? '')
    if (lesson) return <LessonPage key={lesson.id} lesson={lesson} />
  }
  if (page === 'musica') {
    const song = findSong(id ?? '')
    if (!song && isPacked(id ?? '')) return <Fetching key={id} id={id!} />
    if (song && mode === 'ver') return <WatchStage key={song.id} song={song} />
    if (song && isMode(mode)) return <SongPractice key={`${id}/${mode}/${options}`} song={song} mode={mode} options={options} />
    if (song) return <SongPage key={song.id} song={song} />
  }
  if (page === 'treino') return <Session key={plan?.key} plan={plan?.plan ?? dailyPlan(coach, settings.minutes)} />
  if (page === 'adicionar') return id === 'editor'
    ? <AddSong key={mode} edit={mode} />
    : <AddSong key={`${id}/${mode}/${options}`} how={id} title={mode?.slice(0, 120)} author={options === '-' ? '' : options.slice(0, 120)} />
  if (page === 'conhecida' && id) {
    return <KnownSong key={`${id}/${mode}`} title={id} artist={!mode || mode === '-' ? '' : mode} year={Number(options) || undefined} free={extra === 'livre'} />
  }
  if (page === 'microfone') return <MicTest step={id} />

  const start = (p: Plan) => {
    setPlan({ plan: p, key: Date.now() })
    go('treino')
  }
  if (page === 'coach') return <AiCoach onStart={start} onEdit={(from) => { setWorkout(from); go('montar') }} />
  if (page === 'montar') return <WorkoutEditor from={workout ?? { name: '', blocks: [] }} onStart={start} />
  switch (page) {
    case 'trilha': return <Shell at="trilha"><Path /></Shell>
    case 'musicas': return <Shell at="musicas"><Songs /></Shell>
    case 'progresso': return <Shell at="progresso"><Progress /></Shell>
    case 'amigos': return <Shell at="amigos"><Friends code={id} /></Shell>
    case 'ajustes': return <Shell at="ajustes"><SettingsScreen /></Shell>
    default: return <Shell at=""><Today onStart={start} onEdit={(from) => { setWorkout(from); go('montar') }} /></Shell>
  }
}

export function App() {
  return <StoreProvider><AccountProvider><SocialProvider><MicProvider><Screens /></MicProvider></SocialProvider></AccountProvider></StoreProvider>
}
